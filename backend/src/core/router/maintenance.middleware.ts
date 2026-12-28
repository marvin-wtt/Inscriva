import type { NextFunction, Request, Response } from 'express';
import config from '#config/index';

export default (req: Request, res: Response, next: NextFunction) => {
  // The container's health check stays green: maintenance is deliberate.
  if (req.path.startsWith('/health')) {
    next();
    return;
  }

  if (!config.maintenance) {
    next();
    return;
  }

  const retryAfterTime = 3 * 60;
  res.setHeader('Retry-After', retryAfterTime).sendStatus(503);
};
