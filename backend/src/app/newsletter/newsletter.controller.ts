import httpStatus from 'http-status';
import { NewsletterService } from './newsletter.service.js';
import { NewsletterResource } from './newsletter.resource.js';
import validator from './newsletter.validation.js';
import { type Request, type Response } from 'express';
import { BaseController } from '#core/base/BaseController';
import { inject, injectable } from 'inversify';

@injectable()
export class NewsletterController extends BaseController {
  constructor(
    @inject(NewsletterService)
    private readonly newsletterService: NewsletterService,
  ) {
    super();
  }

  async assigned(req: Request, res: Response) {
    const newsletters = await this.newsletterService.getNewslettersByUserId(
      req.authUserId(),
    );

    res.resource(NewsletterResource.collection(newsletters));
  }

  async all(req: Request, res: Response) {
    const { query } = await req.validate(validator.all);

    const { newsletters, nextCursor, limit, total } =
      await this.newsletterService.queryNewsletters(
        { name: query?.name },
        {
          cursor: query?.cursor,
          limit: query?.limit,
          sortBy: query?.sortBy,
          sortType: query?.sortType,
        },
      );

    res.resource(
      NewsletterResource.collection(newsletters).withCursor(
        nextCursor,
        limit,
        total,
      ),
    );
  }

  async show(req: Request, res: Response) {
    await req.validate(validator.show);
    const newsletter = req.modelOrFail('newsletter');

    res.resource(new NewsletterResource(newsletter));
  }

  async store(req: Request, res: Response) {
    const { body } = await req.validate(validator.store);
    const userId = req.authUserId();

    // Bound and authorized by the route: the id arrives in the body, so
    // `organizationFromBody()` resolves it before the guard runs.
    const organization = req.modelOrFail('organization');

    const newsletter = await this.newsletterService.createNewsletter(userId, {
      organizationId: organization.id,
      name: body.name,
      description: body.description,
      replyTo: body.replyTo,
    });

    res.status(httpStatus.CREATED).resource(new NewsletterResource(newsletter));
  }

  async update(req: Request, res: Response) {
    const newsletter = req.modelOrFail('newsletter');
    const { body } = await req.validate(validator.update);

    const updated = await this.newsletterService.updateNewsletter(
      newsletter.id,
      {
        name: body.name,
        description: body.description,
        replyTo: body.replyTo,
        publicSignup: body.publicSignup,
      },
    );

    res.resource(new NewsletterResource(updated));
  }

  async updateOrganization(req: Request, res: Response) {
    const newsletter = req.modelOrFail('newsletter');
    const organization = req.modelOrFail('organization');
    await req.validate(validator.updateOrganization);

    const updated = await this.newsletterService.moveNewsletterToOrganization(
      newsletter.id,
      organization.id,
    );

    res.resource(new NewsletterResource(updated));
  }

  async destroy(req: Request, res: Response) {
    const newsletter = req.modelOrFail('newsletter');
    await req.validate(validator.destroy);

    await this.newsletterService.deleteNewsletter(newsletter.id);

    res.sendStatus(httpStatus.NO_CONTENT);
  }
}
