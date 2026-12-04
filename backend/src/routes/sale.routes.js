const { Router } = require('express');
const { ROLES } = require('../utils/roles');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/sale.controller');
const { idParamSchema } = require('../validators/common.validator');
const { createSaleSchema } = require('../validators/sale.validator');
const { voidSaleSchema, listSalesQuerySchema } = require('../validators/saleManage.validator');
const multer = require('multer');
const AppError = require('../utils/AppError');

const router = Router();
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(AppError.badRequest('Adjunta una imagen JPG, PNG o WebP'));
    }
    return callback(null, true);
  },
});
const parsePaymentEvidenceImage = (req, res, next) =>
  imageUpload.single('image')(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(AppError.badRequest('La imagen no puede superar 5 MB'));
      }
      return next(AppError.badRequest('No se pudo procesar la imagen adjunta'));
    }
    return next(error);
  });

// Toda ruta nueva de este archivo DEBE llevar su authorize(). Los barberos no entran aquí.
const { ADMIN, CASHIER } = ROLES;
const staff = authorize(ADMIN, CASHIER);
const adminOnly = authorize(ADMIN);

router.use(authenticate);

router.get('/', staff, validate(listSalesQuerySchema, 'query'), controller.list);
router.get('/payment-evidence', staff, controller.getPaymentEvidenceConfig);
router.post('/payment-evidence', staff, parsePaymentEvidenceImage, controller.uploadPaymentEvidence);
router.delete(
  '/payment-evidence/:id',
  staff,
  validate(idParamSchema, 'params'),
  controller.deletePaymentEvidence
);
router.post('/', staff, validate(createSaleSchema), controller.create);

router.get('/:id', staff, validate(idParamSchema, 'params'), controller.getById);
router.patch(
  '/:id/void',
  adminOnly,
  validate(idParamSchema, 'params'),
  validate(voidSaleSchema),
  controller.voidSale
);

module.exports = router;