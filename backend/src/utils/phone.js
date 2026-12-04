const normalizePhone = (value) => {
  const digits = String(value).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('57')) return digits.slice(2);
  return digits;
};

module.exports = { normalizePhone };