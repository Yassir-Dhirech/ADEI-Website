import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { createLimiter } from '../middleware/rateLimiter';
import { loginSchema, registerSchema, resetPasswordSchema, sendOtpSchema } from '../validators/schemas';

const router = Router();

const loginLimiter = createLimiter({
  prefix: 'rl:login:',
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Trop de tentatives de connexion, veuillez réessayer plus tard.'
});

const otpLimiter = createLimiter({
  prefix: 'rl:otp:',
  windowMs: 10 * 60 * 1000,
  max: 8,
  message: "Trop de demandes d'OTP, veuillez patienter quelques minutes."
});

const registerLimiter = createLimiter({
  prefix: 'rl:register:',
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "Trop de tentatives d'inscription, veuillez réessayer plus tard."
});

router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/send-otp', otpLimiter, validate(sendOtpSchema), authController.sendOtp);
router.post('/register', registerLimiter, validate(registerSchema), authController.register);
router.post('/forgot-password', otpLimiter, validate(sendOtpSchema), authController.forgotPassword);
router.post('/reset-password', loginLimiter, validate(resetPasswordSchema), authController.resetPassword);
router.post('/logout', authController.logout);

export default router;
