const express = require('express');
const { register, login, verifyEmail, resendCode } = require('../controllers/authController');
const rateLimit = require('express-rate-limit');

const strict = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skip: () => process.env.NODE_ENV === 'test',
});
const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/verify-email', strict, verifyEmail);
router.post('/resend-code', strict, resendCode);

module.exports = router;