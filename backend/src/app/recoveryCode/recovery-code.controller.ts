import { type Request, type Response } from 'express';
import { inject, injectable } from 'inversify';
import { BaseController } from '#core/base/BaseController';
import { UserService } from '#app/user/user.service';
import { SecurityNoticeMessage } from '#app/auth/auth.messages';
import { RecoveryCodeService } from './recovery-code.service.js';
import { RecoveryCodesResource } from './recovery-code.resource.js';

@injectable()
export class RecoveryCodeController extends BaseController {
  constructor(
    @inject(UserService) private readonly userService: UserService,
    @inject(RecoveryCodeService)
    private readonly recoveryCodeService: RecoveryCodeService,
  ) {
    super();
  }

  async generate(req: Request, res: Response) {
    const user = await this.userService.getUserByIdOrFail(req.authUserId());
    const { codes, replaced } = await this.recoveryCodeService.generate(
      user.id,
    );
    // The first codes come with the first second factor, which has its own
    // notice
    if (replaced) {
      await SecurityNoticeMessage.enqueue({
        user,
        notice: 'recoveryCodesRegenerated',
      });
    }

    res.resource(new RecoveryCodesResource(codes));
  }
}
