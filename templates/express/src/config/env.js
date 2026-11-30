const dotenv = require('dotenv');

dotenv.config();

const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const nodeEnv = process.env.NODE_ENV || 'development';
const supportedEnvironments = ['development', 'test', 'production'];
if (!supportedEnvironments.includes(nodeEnv)) {
  throw new Error('NODE_ENV must be development, test, or production.');
}

module.exports = {
  nodeEnv,
  port
};
