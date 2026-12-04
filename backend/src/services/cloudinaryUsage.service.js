const env = require('../config/env');
const paymentEvidenceModel = require('../models/paymentEvidence.model');
const paymentEvidenceService = require('./paymentEvidence.service');

const getUsage = async () => {
  const shops = await paymentEvidenceModel.getUsageByShop();
  if (!env.cloudinary.cloudName) {
    return { configured: false, account: null, shops };
  }

  let accountUsage;
  try {
    accountUsage = await paymentEvidenceService.getCloudinaryAccountUsage();
  } catch (error) {
    console.error('No se pudo consultar la API de uso de Cloudinary:', error.message);
    return {
      configured: true,
      account: null,
      accountError: 'Cloudinary está configurado, pero su API de uso no respondió.',
      shops,
      generatedAt: new Date().toISOString(),
    };
  }
  const resources = accountUsage.resources;
  const resourceCount =
    typeof resources === 'number' ? resources : Number(resources?.usage ?? 0);

  return {
    configured: true,
    account: {
      storageBytes: Number(accountUsage.storage?.usage ?? 0),
      storageLimitBytes: Number(accountUsage.storage?.limit ?? 0) || null,
      resources: resourceCount,
      resourceLimit:
        typeof resources === 'object' ? Number(resources?.limit ?? 0) || null : null,
      bandwidthBytes: Number(accountUsage.bandwidth?.usage ?? 0),
      bandwidthLimitBytes: Number(accountUsage.bandwidth?.limit ?? 0) || null,
    },
    shops,
    generatedAt: new Date().toISOString(),
  };
};

module.exports = { getUsage };
