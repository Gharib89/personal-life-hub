const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Expo removes the react-native export condition on web; the PowerSync web SDK needs it.
config.resolver.unstable_conditionsByPlatform.web.push('react-native-web');

// Each platform bundles only its own PowerSync SDK; the other one resolves to an empty module.
const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = upstreamResolve ?? context.resolveRequest;
  if (platform === 'web') {
    if (moduleName === '@powersync/react-native') return { type: 'empty' };
  } else if (moduleName === '@powersync/web') {
    return { type: 'empty' };
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
