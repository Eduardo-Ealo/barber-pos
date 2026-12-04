const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/client.controller');
const { idParamSchema } = require('../validators/common.validator');
const {
  createClientSchema,
  updateClientSchema,
  updateStatusSchema,
  listClientsQuerySchema,
  createNoteSchema,
  noteParamsSchema,
  paginationQuerySchema,
} = require('../validators/client.validator');

const router = Router();
const { ADMIN, CASHIER, BARBER } = ROLES;
const anyStaff = authorize(ADMIN, CASHIER, BARBER);
const frontDesk = authorize(ADMIN, CASHIER);
const adminOnly = authorize(ADMIN);

router.use(authenticate);

router.get('/', anyStaff, validate(listClientsQuerySchema, 'query'), controller.list);
router.post('/', frontDesk, validate(createClientSchema), controller.create);
router.get('/:id', anyStaff, validate(idParamSchema, 'params'), controller.getById);
router.patch(
  '/:id',
  frontDesk,
  validate(idParamSchema, 'params'),
  validate(updateClientSchema),
  controller.update
);
router.patch(
  '/:id/status',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  controller.setStatus
);
router.get(
  '/:id/notes',
  anyStaff,
  validate(idParamSchema, 'params'),
  validate(paginationQuerySchema, 'query'),
  controller.listNotes
);
router.post(
  '/:id/notes',
  anyStaff,
  validate(idParamSchema, 'params'),
  validate(createNoteSchema),
  controller.addNote
);
router.delete('/:id/notes/:noteId', adminOnly, validate(noteParamsSchema, 'params'), controller.deleteNote);
router.get(
  '/:id/history',
  anyStaff,
  validate(idParamSchema, 'params'),
  validate(paginationQuerySchema, 'query'),
  controller.getHistory
);

module.exports = router;