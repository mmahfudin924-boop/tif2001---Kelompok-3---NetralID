const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const verifyToken = require('../middlewares/verifyToken');
const c = require('../controllers/chatController');

router.use(verifyToken);
router.get('/', c.list);
router.post('/', rateLimit({ windowMs: 60 * 1000, max: 20 }), c.send);
router.post('/:id/report', rateLimit({ windowMs: 60 * 1000, max: 10 }), c.report);

module.exports = router;