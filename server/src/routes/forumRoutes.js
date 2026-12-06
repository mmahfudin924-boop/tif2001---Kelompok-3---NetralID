const router = require('express').Router();
const verifyToken = require('../middlewares/verifyToken');
const c = require('../controllers/forumController');

router.use(verifyToken);
router.get('/', c.listTopics);
router.post('/', c.createTopic);
router.get('/:id', c.getTopic);
router.delete('/:id', c.removeTopic);
router.post('/:id/replies', c.addReply);
router.delete('/:id/replies/:replyId', c.removeReply);

module.exports = router;