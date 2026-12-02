// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// @anthropic-ai/sdk's ESM build (.mjs) has circular imports that Metro evaluates out of order
// ("Cannot access ... before initialization"). Resolve its CommonJS build instead.
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const ctx = moduleName.startsWith('@anthropic-ai/sdk')
    ? { ...context, unstable_conditionNames: ['require', 'react-native'] }
    : context;
  return upstream ? upstream(ctx, moduleName, platform) : ctx.resolveRequest(ctx, moduleName, platform);
};

module.exports = config;
