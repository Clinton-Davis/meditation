// Builds with APP_VARIANT=development become "Stillora Dev": a separate app (own package
// and link scheme) so the live-reloading dev build and the standalone build can both be installed.
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== 'development') return config;
  return {
    ...config,
    name: 'Stillora Dev',
    scheme: 'stillora-dev',
    android: { ...config.android, package: 'com.clintondavis.stillora.dev' },
  };
};
