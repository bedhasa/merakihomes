// Plain JavaScript (not app.config.ts) so EAS CLI can read it on any Node version: a globally run
// eas-cli has no TypeScript compiler, and Node 20 cannot strip types itself.

/** @param {unknown} plugin */
function pluginName(plugin) {
  return Array.isArray(plugin) ? plugin[0] : plugin;
}

/**
 * Native map keys are injected only into generated native configuration, never into extra.
 * @param {import('expo/config').ConfigContext} context
 * @returns {import('expo/config').ExpoConfig}
 */
module.exports = ({ config }) => {
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  const iosGoogleMapsApiKey = process.env.GOOGLE_MAPS_IOS_API_KEY?.trim();
  // Path to the Firebase google-services.json (an EAS "file" environment variable in builds).
  // Push notifications need it; without it the app builds normally and push stays off.
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON?.trim();
  const plugins = [...(config.plugins ?? [])];
    // Add the status bar config plugin.
  if (!plugins.some((plugin) => pluginName(plugin) === 'expo-status-bar')) {
    plugins.push('expo-status-bar');
  }

  // Allow HTTP only when the configured API URL uses HTTP.
  if (!plugins.some((plugin) => pluginName(plugin) === 'expo-build-properties')) {
    plugins.push([
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic:
            process.env.EXPO_PUBLIC_API_URL?.trim().startsWith('http://') ?? false,
        },
      },
    ]);
  }

  if (!plugins.some((plugin) => pluginName(plugin) === 'expo-location')) {
    plugins.push([
      'expo-location',
      {
        locationWhenInUsePermission:
          'Allow Meraki Services to use your location when you choose a service location.',
      },
    ]);
  }

  if (!plugins.some((plugin) => pluginName(plugin) === 'expo-notifications')) {
    plugins.push(['expo-notifications', { color: '#142B4A' }]);
  }

  const hasMapsPlugin = plugins.some((plugin) => pluginName(plugin) === 'react-native-maps');
  if (!hasMapsPlugin && (androidGoogleMapsApiKey || iosGoogleMapsApiKey)) {
    plugins.push([
      'react-native-maps',
      {
        ...(androidGoogleMapsApiKey ? { androidGoogleMapsApiKey } : {}),
        ...(iosGoogleMapsApiKey ? { iosGoogleMapsApiKey } : {}),
      },
    ]);
  }

  return {
    ...config,
    plugins,
    android: {
      ...config.android,
      package: config.android?.package || 'com.merakihomes.mobile',
      ...(googleServicesFile ? { googleServicesFile } : {}),
      ...(androidGoogleMapsApiKey
        ? { config: { ...config.android?.config, googleMaps: { apiKey: androidGoogleMapsApiKey } } }
        : {}),
    },
    ios: {
      ...config.ios,
      bundleIdentifier: config.ios?.bundleIdentifier || 'com.merakihomes.mobile',
      ...(iosGoogleMapsApiKey
        ? { config: { ...config.ios?.config, googleMapsApiKey: iosGoogleMapsApiKey } }
        : {}),
    },
    extra: {
      ...config.extra,
      googleMapsAndroidConfigured: Boolean(androidGoogleMapsApiKey),
      googleMapsIosConfigured: Boolean(iosGoogleMapsApiKey),
      pushConfigured: Boolean(googleServicesFile),
    },
  };
};
