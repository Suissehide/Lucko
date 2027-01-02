import { defineConfig, devices } from '@playwright/test'
import { API_URL, APP_URL, DATABASE_URL, SITE_URL } from './urls'

const CI = !!process.env.CI
const root = '../..'

export default defineConfig({
  testDir: './tests',
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : 4,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: APP_URL,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'telephone', use: { ...devices['Pixel 7'] }, testIgnore: 'site.spec.ts' },
  ],
  // Builds de production, comme ce qui part en ligne. L'une après l'autre : l'API d'abord, avec sa base
  webServer: [
    {
      cwd: root,
      command: [
        'node apps/e2e/reset-db.mjs',
        'pnpm turbo run build --filter=@lucko/api',
        'cd apps/api',
        'pnpm exec prisma migrate deploy',
        'node dist/seed/run.js demo',
        'node dist/main.js',
      ].join(' && '),
      url: `${API_URL}/health`,
      timeout: 180_000,
      env: {
        NODE_ENV: 'test',
        API_PORT: new URL(API_URL).port,
        DATABASE_URL,
        CORS_ORIGINS: `${APP_URL},${SITE_URL}`,
        BETTER_AUTH_URL: API_URL,
        BETTER_AUTH_SECRET: 'e2e-uniquement-pas-un-vrai-secret',
        APP_URL,
        DEV_AUTH_HEADER: 'false',
        // Pas d'import OpenStreetMap : les tests ne dépendent d'aucun service externe
        OVERPASS_URLS: 'http://localhost:1',
        // Vides même si le .env du développeur les renseigne
        SMTP_URL: '',
        SENTRY_DSN: '',
        TURNSTILE_SECRET_KEY: '',
        SENTRY_ENVIRONMENT: 'test',
        SIGHTENGINE_API_USER: '',
        SIGHTENGINE_API_SECRET: '',
      },
    },
    {
      cwd: `${root}/apps/mobile`,
      command: [
        'pnpm turbo run build --filter=@lucko/mobile^...',
        'pnpm exec expo export --platform web --output-dir dist',
        `node ../e2e/serve-app.mjs ${new URL(APP_URL).port}`,
      ].join(' && '),
      url: APP_URL,
      timeout: 300_000,
      env: {
        EXPO_PUBLIC_API_URL: API_URL,
        EXPO_PUBLIC_SITE_URL: SITE_URL,
        EXPO_PUBLIC_DEV_USER_ID: '',
        EXPO_PUBLIC_UMAMI_WEBSITE_ID: '',
        EXPO_PUBLIC_SENTRY_DSN: '',
        EXPO_PUBLIC_TURNSTILE_SITE_KEY: '',
      },
    },
    {
      cwd: `${root}/apps/web`,
      command: `pnpm exec next build && pnpm exec next start --port ${new URL(SITE_URL).port}`,
      url: SITE_URL,
      timeout: 300_000,
      env: {
        NEXT_PUBLIC_API_URL: API_URL,
        NEXT_PUBLIC_SITE_URL: SITE_URL,
        NEXT_PUBLIC_APP_URL: APP_URL,
        NEXT_PUBLIC_SENTRY_DSN: '',
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: '',
      },
    },
  ],
})
