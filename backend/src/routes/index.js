import { Router } from 'express';
import authRoutes from './authRoutes.js';
import webauthnRoutes from './webauthnRoutes.js';
import * as logsController from '../controllers/logsController.js';
import { requireFullAuth } from '../middlewares/authJwt.js';

const router = Router();

router.use(authRoutes);
router.use('/webauthn', webauthnRoutes);
router.get('/logs', requireFullAuth, logsController.getLogs);

export default router;
