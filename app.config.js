/** Everything lives in app.json. This only adds Google's file for Android alerts when it is there, so the app still builds without it. */
const fs = require('fs');
module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON || './google-services.json', has = fs.existsSync(file);
  return { ...config, android: { ...config.android, ...(has ? { googleServicesFile: file } : {}) }, extra: { ...config.extra, googleAlerts: has } };
};
