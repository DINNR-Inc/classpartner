const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

module.exports = {
  packagerConfig: {
    asar: {
      unpack: '**/node_modules/better-sqlite3/**/*',
    },
    icon: './assets/classpartner-light-optimized', // Will use .icns on macOS, .ico on Windows/Linux
    extraResource: [
      '.env',
      // Next.js standalone server (includes static and public after postbuild)
      'apps/dashboard/.next/standalone',
    ],
    executableName: 'classpartner',
  },
  rebuildConfig: {},
  makers: [
    // Squirrel requires Wine on macOS - use ZIP for cross-platform builds
    // {
    //   name: '@electron-forge/maker-squirrel',
    //   config: {
    //     name: 'classpartner',
    //     setupIcon: './build/icon.ico',
    //   },
    // },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin', 'win32'],
    },
    {
      name: '@electron-forge/maker-deb',
      config: {
        options: {
          bin: 'classpartner',
        },
      },
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {
        options: {
          bin: 'classpartner',
        },
      },
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};