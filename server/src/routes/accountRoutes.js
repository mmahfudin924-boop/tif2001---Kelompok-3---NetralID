const router = require('express').Router();
const verifyToken = require('../middlewares/verifyToken');
const uploadImage = require('../middlewares/uploadImage');
const controller = require('../controllers/accountController');

// Semua route akun wajib token; data selalu milik pengguna yang login (req.user.id)
router.use(verifyToken);

router.get('/', controller.me);
router.put('/', controller.updateProfile);
router.put('/password', controller.changePassword);
router.post('/avatar', uploadImage, controller.uploadAvatar);
router.delete('/avatar', controller.removeAvatar);

module.exports = router;