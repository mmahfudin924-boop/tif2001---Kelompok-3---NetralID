const router = require('express').Router();
const verifyToken = require('../middlewares/verifyToken');
const controller = require('../controllers/cashController');

router.use(verifyToken);
router.get('/', controller.list);
router.post('/', controller.create);
router.put('/:id', controller.update);
router.delete('/:id', controller.remove);

module.exports = router;