import type { ConfigContext, ExpoConfig } from 'expo/config'

// Posée par le profil EAS `preview` : appli distincte de la prod, installable à côté sur le même téléphone
const IS_STAGING = process.env.APP_VARIANT === 'staging'

export default ({ config }: ConfigContext): ExpoConfig => {
  const app = config as ExpoConfig
  if (!IS_STAGING) return app

  return {
    ...app,
    name: 'Lucko Staging',
    scheme: 'lucko-staging',
    icon: './assets/icon-staging.png',
    ios: { ...app.ios, bundleIdentifier: 'fr.lucko.app.staging' },
    android: {
      ...app.android,
      package: 'fr.lucko.app.staging',
      adaptiveIcon: {
        ...app.android?.adaptiveIcon,
        foregroundImage: './assets/adaptive-icon-staging.png',
      },
    },
  }
}
