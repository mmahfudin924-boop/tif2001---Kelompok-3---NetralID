const router = require('express').Router();
const verifyToken = require('../middlewares/verifyToken');
const requireRole = require('../middlewares/requireRole');
const c = require('../controllers/adminController');

router.use(verifyToken, requireRole('admin', 'super_admin'));
router.get('/reports', c.listReports);
router.patch('/chat/:id/hide', c.hideMessage);
router.patch('/users/:id/mute', c.muteUser);
router.patch('/users/:id/active', c.setActive);

module.exports = router;