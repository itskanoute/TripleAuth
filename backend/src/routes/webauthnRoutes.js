import { Router } from 'express';
import * as webauthnController from '../controllers/webauthnController.js';
import { requireJwtStep, WEBAUTHN_STEP } from '../middlewares/authJwt.js';

const router = Router();

router.use(requireJwtStep(WEBAUTHN_STEP));

router.post('/register', webauthnController.registerCredential);
router.post('/authenticate', webauthnController.authenticateCredential);

export default router;
