const { Router } = require('express');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const controller = require('../controllers/notification.controller');
const { idParamSchema, listNotificationsQuerySchema } = require('../validators/notification.validator');

const router = Router();

router.use(authenticate);
router.get('/', validate(listNotificationsQuerySchema, 'query'), controller.list);
router.patch('/read-all', controller.markAllRead);
router.patch('/:id/read', validate(idParamSchema, 'params'), controller.markRead);

module.exports = router;
