/** The pieces for the watch face and the Smart Stack. @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch-widget',
  name: 'CalInboxWatchFace',
  displayName: 'CalInbox',
  bundleIdentifier: '.watch.face',
  deploymentTarget: '10.0',
  colors: { $accent: '#FFCF4A', $widgetBackground: '#1E2A26' },
  frameworks: ['SwiftUI', 'WidgetKit'],
  entitlements: { 'com.apple.security.application-groups': ['group.app.calinbox'] },
};
