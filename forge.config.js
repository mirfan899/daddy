const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

module.exports = {
    packagerConfig: {
        asar: true,
        extraResource: ['./src/assets/SystemAudioDump'],
        name: 'Daddy',
        icon: 'src/assets/logo',
        // keep build outputs and installers in the repo root out of app.asar
        ignore: [/^\/out($|\/)/, /^\/out-portable($|\/)/, /^\/Daddy-/i, /^\/installer\.iss$/],
        // use `security find-identity -v -p codesigning` to find your identity
        // for macos signing
        // also fuck apple
        // Ad-hoc signature ('-'): re-signs the app after packaging so its signature matches Daddy's Info.plist and bundle ID.
        // Without it macOS refuses the microphone with no prompt. For distribution, put a Developer ID identity here.
        osxSign: {
            identity: '-',
            identityValidation: false,
            optionsForFile: filePath => {
                return {
                    entitlements: 'entitlements.plist',
                };
            },
        },
        // notarize if off cuz i ran this for 6 hours and it still didnt finish
        // osxNotarize: {
        //    appleId: 'your apple id',
        //    appleIdPassword: 'app specific password',
        //    teamId: 'your team id',
        // },
    },
    rebuildConfig: {},
    makers: [
        {
            name: '@electron-forge/maker-squirrel',
            config: {
                name: 'daddy',
                productName: 'Daddy',
                shortcutName: 'Daddy',
                createDesktopShortcut: true,
                createStartMenuShortcut: true,
            },
        },
        {
            name: '@electron-forge/maker-dmg',
            platforms: ['darwin'],
        },
        {
            name: '@reforged/maker-appimage',
            platforms: ['linux'],
            config: {
                options: {
                    bin: 'Daddy',
                    name: 'Daddy',
                    productName: 'Daddy',
                    genericName: 'AI Assistant',
                    description: 'AI assistant for interviews and learning',
                    categories: ['Development', 'Education'],
                    icon: 'src/assets/logo.png',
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
