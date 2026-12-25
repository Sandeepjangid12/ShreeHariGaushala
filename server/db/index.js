const config = require('../config');
module.exports = function createDb() {
  if (config.useMemoryDb) return require('./memory')();
  return require('./mongo')(config.mongoUri);
};
