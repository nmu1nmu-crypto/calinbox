/** Everything lives in app.json. This only adds Google's file for Android alerts when it is there, so the app still builds without it, and the Google Play build number. */
const fs = require('fs');
module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON || './google-services.json', has = fs.existsSync(file);
  const build = Number(process.env.ANDROID_BUILD) || 0; // Google Play refuses a number it has seen before
  return { ...config, android: { ...config.android, ...(build ? { versionCode: build } : {}), ...(has ? { googleServicesFile: file } : {}) }, extra: { ...config.extra, googleAlerts: has } };
};
