import { Router } from 'express';
import { getHealthHandler, getLivenessHandler, getReadinessHandler } from './health.controller';

const healthRouter = Router();

healthRouter.get('/', getHealthHandler);
healthRouter.get('/live', getLivenessHandler);
healthRouter.get('/ready', getReadinessHandler);

export { healthRouter };
