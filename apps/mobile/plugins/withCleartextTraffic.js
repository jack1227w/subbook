const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Beta-only: allow http:// on the LAN for self-hosted sync testing.
 * A production release should use HTTPS and remove this plugin.
 */
module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:usesCleartextTraffic'] = 'true';
    }
    return config;
  });
};
