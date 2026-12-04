const { v2: cloudinary } = require('cloudinary');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const { withTransaction } = require('../config/db');
const { slugify } = require('../utils/slug');
const paymentEvidenceModel = require('../models/paymentEvidence.model');

if (env.cloudinary.cloudName) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

const getConfig = async (barbershopId) => {
  const shop = await paymentEvidenceModel.findShopConfig(barbershopId);
  if (!shop) throw AppError.notFound('Barbería no encontrada');
  return { enabled: Boolean(shop.payment_evidence_enabled) };
};

const uploadToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder,
          resource_type: 'image',
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
          use_filename: false,
          unique_filename: true,
          overwrite: false,
        },
        (error, result) => {
          if (error) return reject(error);
          if (!result?.public_id || !result.secure_url) {
            return reject(new Error('Cloudinary no devolvió los datos de la imagen'));
          }
          return resolve(result);
        }
      )
      .end(buffer);
  });

const getCloudinaryAccountUsage = () => cloudinary.api.usage();

const upload = async (actor, file) => {
  if (!file) throw AppError.badRequest('Selecciona una imagen para adjuntar');

  const shop = await paymentEvidenceModel.findShopConfig(actor.barbershopId);
  if (!shop) throw AppError.notFound('Barbería no encontrada');
  if (!shop.payment_evidence_enabled) {
    throw AppError.forbidden('La captura de pagos no está habilitada para esta barbería');
  }
  if (!env.cloudinary.cloudName) {
    throw new AppError('Cloudinary no está configurado en el servidor', 503);
  }

  const shopName = slugify(shop.name) || 'barberia';
  const folder = `barberias/${shopName}-${shop.id}/comprobantes-pago`;
  const asset = await uploadToCloudinary(file.buffer, folder);

  try {
    const id = await paymentEvidenceModel.createUpload({
      barbershopId: actor.barbershopId,
      userId: actor.id,
      publicId: asset.public_id,
      secureUrl: asset.secure_url,
    });
    return { id, secureUrl: asset.secure_url };
  } catch (error) {
    try {
      await cloudinary.uploader.destroy(asset.public_id, { resource_type: 'image' });
    } catch (cleanupError) {
      console.error('No se pudo limpiar la imagen de Cloudinary tras fallar su registro:', cleanupError.message);
    }
    throw error;
  }
};

const deleteUpload = async (actor, id) => {
  const upload = await withTransaction(async (conn) => {
    const row = await paymentEvidenceModel.lockUploadForDeletion(
      id,
      actor.barbershopId,
      actor.id,
      conn
    );
    if (!row) return null;
    if (row.payment_id) throw AppError.conflict('La captura ya está asociada a un pago');
    await paymentEvidenceModel.markDeleting(row.id, conn);
    return row;
  });
  if (!upload) throw AppError.notFound('Captura de pago no encontrada');
  if (!env.cloudinary.cloudName) {
    await paymentEvidenceModel.releaseDeletion(upload.id);
    throw new AppError('Cloudinary no está configurado en el servidor', 503);
  }

  let cloudinaryResult;
  try {
    cloudinaryResult = await cloudinary.uploader.destroy(upload.cloudinary_public_id, {
      resource_type: 'image',
    });
  } catch (error) {
    try {
      await paymentEvidenceModel.releaseDeletion(upload.id);
    } catch (releaseError) {
      console.error('No se pudo liberar la captura tras fallar su eliminación:', releaseError.message);
    }
    console.error('Falló la eliminación de la captura en Cloudinary:', error.message);
    throw new AppError('No se pudo eliminar la captura de Cloudinary', 503);
  }
  if (!['ok', 'not found'].includes(cloudinaryResult.result)) {
    await paymentEvidenceModel.releaseDeletion(upload.id);
    throw new AppError('Cloudinary no confirmó la eliminación de la captura', 503);
  }

  const deletion = await paymentEvidenceModel.deleteMarkedUpload(upload.id);
  if (deletion.affectedRows !== 1) {
    throw AppError.conflict('La captura cambió mientras se eliminaba; actualiza e inténtalo de nuevo');
  }
  return { deleted: true };
};

module.exports = { getConfig, upload, deleteUpload, getCloudinaryAccountUsage };
