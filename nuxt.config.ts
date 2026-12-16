export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  telemetry: false,
  modules: ['@nuxtjs/color-mode', '@nuxt/icon', '@unocss/nuxt'],
  css: ['@unocss/reset/tailwind.css', '~/assets/css/main.css'],
  colorMode: {
    preference: 'system',
    fallback: 'light',
    storage: 'localStorage',
    storageKey: 'dash42:theme',
    classSuffix: '',
    dataValue: 'theme',
    persistOnLoad: false,
  },
  icon: {
    mode: 'svg',
    provider: 'server',
    serverBundle: 'local',
    fallbackToApi: false,
    collections: ['fa6-solid', 'simple-icons'],
  },
  app: {
    head: {
      title: 'Dash42',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        {
          name: 'description',
          content: 'A lightweight, JSON-driven service dashboard for Gensokyo Network.',
        },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
  runtimeConfig: {
    dashboardConfigFile: 'data/dashboard.json',
    dashboardConfigUrl: '',
    trustProxy: 'loopback',
    public: {
      siteUrl: '',
    },
  },
  typescript: {
    strict: true,
  },
})
