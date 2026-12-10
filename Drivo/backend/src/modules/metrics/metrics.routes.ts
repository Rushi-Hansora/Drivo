import { Router, type NextFunction, type Request, type Response } from 'express';
import { env } from '../../config/env';
import { metricsRegistry } from '../../config/metrics';
import { checkDatabaseConnection } from '../../config/prisma';
import { dbConnectionUp } from '../../config/metrics';
import { AppError } from '../../utils/appError';

const metricsRouter = Router();

metricsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (env.METRICS_TOKEN) {
      const authHeader = req.header('authorization');
      if (authHeader !== `Bearer ${env.METRICS_TOKEN}`) {
        throw new AppError('Unauthorized metrics access', 401, 'UNAUTHORIZED');
      }
    }

    const dbHealth = await checkDatabaseConnection();
    dbConnectionUp.set(dbHealth.status === 'connected' ? 1 : 0);

    res.setHeader('Content-Type', metricsRegistry.contentType);
    res.status(200).send(await metricsRegistry.metrics());
  } catch (error) {
    next(error);
  }
});

export { metricsRouter };
