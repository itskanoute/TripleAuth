import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireJwtStep, LOGIN_STEP } from '../middlewares/authJwt.js';
import {
  loginRateLimiter,
  otpRateLimiter,
  resendEmailOtpLimiter,
} from '../middlewares/rateLimiters.js';

const router = Router();

router.post('/register', authController.register);
router.post('/login', loginRateLimiter, authController.login);
router.post('/verify-otp', otpRateLimiter, requireJwtStep(LOGIN_STEP), authController.verifyOtp);
router.post(
  '/resend-email-otp',
  resendEmailOtpLimiter,
  otpRateLimiter,
  requireJwtStep(LOGIN_STEP),
  authController.resendEmailOtp
);

export default router;
