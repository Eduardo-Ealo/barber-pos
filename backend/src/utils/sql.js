const escapeLike = (value) => value.replace(/[!%_]/g, '!$&');

module.exports = { escapeLike };