const router = require('express').Router();
const verifyToken = require('../middlewares/verifyToken');
const controller = require('../controllers/settingsController');

router.use(verifyToken);
router.get('/', controller.get);
router.put('/', controller.save);

module.exports = router;