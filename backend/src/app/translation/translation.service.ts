import { inspect } from 'node:util';
import { inject, injectable } from 'inversify';
import { TranslationProviderFactory } from '#app/translation/translation.factory';
import type { TranslationProvider } from '#app/translation/translation.provider';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import config from '#config/index';
import logger from '#core/logger';
import { FeaturePauseService } from '#app/featurePause/feature-pause.service';
import { assertFeatureNotPaused } from '#app/featurePause/feature-pause.middleware';

@injectable()
export class TranslationService {
  private readonly provider: TranslationProvider | undefined;

  constructor(
    @inject(FeaturePauseService)
    private readonly featurePauseService: FeaturePauseService,
  ) {
    const factory = new TranslationProviderFactory();
    this.provider = factory.create(config.translation.driver);

    if (this.provider) {
      logger.info(`Using translation provider: ${this.provider.name}`);
    }
  }

  /** Configured, and not paused by an administrator. */
  async isAvailable(): Promise<boolean> {
    return (
      this.provider !== undefined &&
      !(await this.featurePauseService.isPaused('translation'))
    );
  }

  async translate(
    text: string,
    targetLocales: string[],
    sourceLocale?: string,
  ): Promise<Record<string, string | null>> {
    if (!this.provider) {
      throw new ApiError(
        httpStatus.SERVICE_UNAVAILABLE,
        'Translation is not configured.',
        { code: 'TRANSLATION_NOT_CONFIGURED', fault: false },
      );
    }
    // Each call is a paid request to the provider.
    await assertFeatureNotPaused('translation');

    const provider = this.provider;
    const results = await Promise.allSettled(
      targetLocales.map((targetLocale) =>
        provider.translate(text, targetLocale, sourceLocale),
      ),
    );

    const translations: Record<string, string | null> = {};
    const reasons: unknown[] = [];
    results.forEach((result, index) => {
      const targetLocale = targetLocales[index];

      if (result.status === 'fulfilled') {
        translations[targetLocale] = result.value;
      } else {
        const reason: unknown = result.reason;
        const cause = reason instanceof Error ? reason.cause : undefined;
        reasons.push(reason);
        logger.warn(
          `Translation to "${targetLocale}" failed: ${String(reason)}` +
            (cause !== undefined
              ? ` (caused by: ${cause instanceof Error ? String(cause) : inspect(cause)})`
              : ''),
        );
        translations[targetLocale] = null;
      }
    });

    // A partial failure still returns the locales that did work. A total one
    // has nothing to show for it, so the provider's error is raised rather than
    // an all-`null` 200 the client renders as a spinner that resolves to
    // nothing.
    if (reasons.length === results.length) {
      throw reasons[0] instanceof ApiError
        ? reasons[0]
        : new ApiError(httpStatus.BAD_GATEWAY, 'Translation failed.', {
            cause: reasons[0],
            code: 'TRANSLATION_PROVIDER_ERROR',
          });
    }

    return translations;
  }
}
