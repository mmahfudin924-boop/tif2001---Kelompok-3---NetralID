const router = require('express').Router();
const verifyToken = require('../middlewares/verifyToken');
const controller = require('../controllers/dashboardController');

router.use(verifyToken);
router.get('/summary', controller.summary);

module.exports = router;