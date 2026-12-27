/** The Apple Watch app. It shows what the phone last sent and never talks to the server itself. @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch',
  name: 'CalInboxWatch',
  displayName: 'CalInbox',
  bundleIdentifier: '.watch',
  deploymentTarget: '10.0',
  icon: '../../assets/icon.png',
  colors: { $accent: '#FFCF4A' },
  frameworks: ['SwiftUI', 'WatchConnectivity', 'WidgetKit'],
  entitlements: { 'com.apple.security.application-groups': ['group.app.calinbox'] },
};
