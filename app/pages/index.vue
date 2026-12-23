<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { DashboardConfig, VisitorInfo } from '../../shared/types/dashboard'

interface DashboardData {
  config: DashboardConfig
  visitor: VisitorInfo | null
}

type LoadOutcome = { ok: true; data: DashboardData } | { ok: false; message: string }

const DEFAULT_DESCRIPTION = 'Services and links for Gensokyo Network.'

const runtimeConfig = useRuntimeConfig()
const requestEvent = import.meta.server ? useRequestEvent() : undefined
const route = useRoute()
const requestUrl = useRequestURL()
const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')

function extractErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const candidate = error as { data?: { message?: string }; message?: string }
    return (
      candidate.data?.message ?? candidate.message ?? 'Unable to load the dashboard configuration.'
    )
  }
  return 'Unable to load the dashboard configuration.'
}

async function loadDashboard(): Promise<LoadOutcome> {
  try {
    if (import.meta.server) {
      const event = requestEvent
      if (!event) throw new Error('The request event is unavailable.')
      event.node.res.setHeader('cache-control', 'private, no-store')

      const [{ loadDashboardConfig }, { getVisitor }, { filterDashboardConfig }] =
        await Promise.all([
          import('../../server/utils/dashboard-config'),
          import('../../server/utils/visitor'),
          import('../../shared/utils/dashboard'),
        ])

      const config = await loadDashboardConfig(runtimeConfig)
      const visitor = getVisitor(event, runtimeConfig.trustProxy)
      return {
        ok: true,
        data: {
          config: filterDashboardConfig(config, visitor.ip, {
            hasForwardedFor: visitor.hasForwardedFor,
          }),
          visitor,
        },
      }
    }

    const [configResult, visitorResult] = await Promise.allSettled([
      $fetch<DashboardConfig>('/api/config'),
      $fetch<VisitorInfo>('/api/visitor'),
    ])
    if (configResult.status === 'rejected') throw configResult.reason

    return {
      ok: true,
      data: {
        config: configResult.value,
        visitor: visitorResult.status === 'fulfilled' ? visitorResult.value : null,
      },
    }
  } catch (error) {
    if (import.meta.server) {
      if (requestEvent) requestEvent.node.res.statusCode = 500
    }
    return { ok: false, message: extractErrorMessage(error) }
  }
}

const {
  data: outcome,
  pending,
  refresh,
} = await useAsyncData('dash42-dashboard', loadDashboard, { watch: [] })

const searchQuery = ref('')

const dashboard = computed(() => (outcome.value?.ok ? outcome.value.data : null))
const config = computed(() => dashboard.value?.config ?? null)
const visitor = computed(() => dashboard.value?.visitor ?? null)
const loadError = computed(() =>
  outcome.value && outcome.value.ok === false ? outcome.value.message : null,
)
const loading = computed(() => !dashboard.value && (pending.value || !outcome.value))

watch(
  config,
  (nextConfig) => {
    if (!import.meta.client || !nextConfig || nextConfig.theme === 'system') return
    if (colorMode.preference === 'system') colorMode.preference = nextConfig.theme
  },
  { immediate: true },
)

const pageTitle = computed(() => config.value?.title ?? 'Dash42')
const pageDescription = computed(() => config.value?.description ?? DEFAULT_DESCRIPTION)
const siteInitial = computed(
  () => Array.from((config.value?.title ?? 'Dash42').trim())[0]?.toLocaleUpperCase() ?? 'D',
)

const configuredSiteUrl = String(runtimeConfig.public.siteUrl ?? '').replace(/\/+$/, '')

const canonicalUrl = computed(() => {
  const base = configuredSiteUrl || requestUrl.origin
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  try {
    return new URL(route.path, normalizedBase).href
  } catch {
    return `${requestUrl.origin}${route.path}`
  }
})

const structuredData = computed(() => {
  const currentConfig = config.value
  if (!currentConfig) return null

  const items = currentConfig.sections.flatMap((section) => section.items)
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: currentConfig.title,
    description: currentConfig.description ?? pageDescription.value,
    url: canonicalUrl.value,
    inLanguage: 'en',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Thing',
          name: item.title,
          ...(item.description ? { description: item.description } : {}),
          ...(item.url ? { url: item.url } : {}),
        },
      })),
    },
  }
})

useSeoMeta({
  title: () => pageTitle.value,
  description: () => pageDescription.value,
  ogTitle: () => pageTitle.value,
  ogDescription: () => pageDescription.value,
  ogType: 'website',
  ogSiteName: () => pageTitle.value,
  ogUrl: () => canonicalUrl.value,
  ogLocale: 'en_US',
  twitterCard: 'summary',
  twitterTitle: () => pageTitle.value,
  twitterDescription: () => pageDescription.value,
  robots: () => (loadError.value ? 'noindex, nofollow' : 'index, follow'),
})

useHead(() => ({
  meta: [
    {
      name: 'theme-color',
      content: isDark.value ? '#0b0d15' : '#f4f0e8',
    },
  ],
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: structuredData.value
    ? [
        {
          type: 'application/ld+json',
          key: 'dash42-structured-data',
          innerHTML: JSON.stringify(structuredData.value).replace(/</g, '\\u003c'),
        },
      ]
    : [],
}))

const visitorIp = computed(() => visitor.value?.ip ?? null)

const visitorTooltip = computed(() => {
  const info = visitor.value
  if (!info?.ip) return 'Visitor IP unavailable'

  const sourceLabels: Record<string, string> = {
    'x-forwarded-for': 'X-Forwarded-For',
    'x-real-ip': 'X-Real-IP',
    socket: 'the TCP connection',
    unavailable: 'an unavailable source',
  }
  const source = sourceLabels[info.source] ?? info.source
  const bypassNote = info.hasForwardedFor
    ? ''
    : ' No X-Forwarded-For header was present, so IP filters are bypassed.'
  return `Visitor IP from ${source}.${bypassNote}`
})

const normalizedQuery = computed(() => searchQuery.value.trim().toLocaleLowerCase())
const searching = computed(() => normalizedQuery.value.length > 0)

function includesQuery(...values: Array<string | undefined>): boolean {
  return values.some((value) => value?.toLocaleLowerCase().includes(normalizedQuery.value))
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural
}

const displaySections = computed(() => {
  const sections = config.value?.sections ?? []
  if (!searching.value) return sections

  return sections
    .map((section) => {
      if (includesQuery(section.title, section.description)) return section
      return {
        ...section,
        items: section.items.filter((item) =>
          includesQuery(item.title, item.description, item.url, item.copy),
        ),
      }
    })
    .filter((section) => section.items.length > 0)
})

const visibleItemCount = computed(
  () => config.value?.sections.reduce((total, section) => total + section.items.length, 0) ?? 0,
)

const displayItemCount = computed(() =>
  displaySections.value.reduce((total, section) => total + section.items.length, 0),
)

const summaryText = computed(() => {
  const currentConfig = config.value
  if (!currentConfig) return ''

  if (searching.value) {
    const count = displayItemCount.value
    const groups = displaySections.value.length
    if (count === 0) return 'No matches'
    return `Found ${count} ${pluralize(count, 'service')} in ${groups} ${pluralize(groups, 'group')}`
  }

  const groups = currentConfig.sections.length
  return `${visibleItemCount.value} ${pluralize(visibleItemCount.value, 'service')} in ${groups} ${pluralize(groups, 'group')}`
})

const footerText = computed(() => config.value?.footer ?? config.value?.title ?? 'Dash42')

function retry(): void {
  void refresh()
}
</script>

<template>
  <div
    class="mx-auto w-full max-w-[1400px] px-4 pb-8 pt-5 sm:px-7 sm:pb-9 sm:pt-6 2xl:max-w-[1720px]"
  >
    <DashboardSkeleton v-if="loading" />

    <section
      v-else-if="loadError !== null"
      class="mx-auto mt-[10vh] flex max-w-[640px] flex-col items-start rounded-[22px] border border-border bg-surface p-[clamp(22px,4vw,34px)] shadow-strong"
      role="alert"
    >
      <span
        class="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-[15px] bg-accent-soft text-accent"
        aria-hidden="true"
      >
        <Icon name="fa6-solid:triangle-exclamation" class="text-[22px]" aria-hidden="true" />
      </span>
      <p class="eyebrow mb-2">Configuration error</p>
      <h1
        class="m-0 text-[clamp(1.5rem,3.4vw,1.95rem)] font-bold leading-[1.15] tracking-[-0.035em]"
      >
        The dashboard is temporarily unavailable
      </h1>
      <p class="mb-0 mt-3 break-words text-[0.88rem] leading-[1.65] text-text-soft">
        {{ loadError }}
      </p>
      <button type="button" class="btn-primary mt-5" @click="retry">
        <Icon name="fa6-solid:rotate-right" class="text-[15px]" aria-hidden="true" />
        Retry
      </button>
      <p class="mb-0 mt-3.5 text-[0.76rem] leading-[1.7] text-text-muted">
        Make sure the JSON configuration is reachable, or check the server environment variables
        <code
          class="break-words rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[0.74rem]"
          >NUXT_DASHBOARD_CONFIG_FILE</code
        >
        /
        <code
          class="break-words rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[0.74rem]"
          >NUXT_DASHBOARD_CONFIG_URL</code
        >.
      </p>
    </section>

    <template v-else-if="config && dashboard">
      <header class="flex items-start justify-between gap-3 sm:gap-5">
        <div class="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
          <span
            class="inline-flex h-11 w-11 flex-none items-center justify-center rounded-[14px] text-accent-contrast [background:linear-gradient(145deg,var(--accent),var(--accent-deep))] sm:h-[52px] sm:w-[52px] sm:rounded-[17px]"
          >
            <Icon
              v-if="config.icon"
              :name="config.icon"
              class="text-[24px] sm:text-[28px]"
              aria-hidden="true"
            />
            <span
              v-else
              class="text-[24px] font-bold leading-none sm:text-[28px]"
              aria-hidden="true"
            >
              {{ siteInitial }}
            </span>
          </span>
          <div class="min-w-0">
            <p class="eyebrow">
              <span class="hidden h-px w-4 bg-current opacity-70 sm:block" aria-hidden="true" />
              Service directory
            </p>
            <h1
              class="mb-0 mt-1 break-words text-[clamp(1.5rem,5vw,1.9rem)] font-bold leading-[1.05] tracking-[-0.04em] [text-wrap:balance] sm:mt-1.5 sm:text-[clamp(1.8rem,3vw,2.35rem)] sm:tracking-[-0.045em]"
            >
              {{ config.title }}
            </h1>
            <p
              v-if="config.description"
              class="mb-0 mt-1.5 max-w-[62ch] text-[0.85rem] leading-[1.55] text-text-soft [text-wrap:pretty] sm:mt-2 sm:text-[clamp(0.86rem,1.1vw,0.92rem)]"
            >
              {{ config.description }}
            </p>
          </div>
        </div>
        <ClientOnly>
          <ThemeToggle />
          <template #fallback>
            <span
              class="inline-flex h-9 w-9 flex-none items-center justify-center rounded-full border border-border bg-surface sm:w-[74px]"
              aria-hidden="true"
            />
          </template>
        </ClientOnly>
      </header>

      <div class="mt-4 flex flex-col gap-2.5 sm:mt-5 sm:flex-row sm:items-center sm:gap-4">
        <SearchField v-model="searchQuery" />
        <p
          class="m-0 flex-none pl-1 text-[0.75rem] font-medium text-text-muted tabular-nums sm:whitespace-nowrap sm:pl-0"
          role="status"
          aria-live="polite"
        >
          {{ summaryText }}
        </p>
      </div>

      <main class="mt-5 sm:mt-6" aria-label="Services">
        <div v-if="displaySections.length > 0" class="gap-x-7 2xl:columns-2">
          <ServiceSection
            v-for="(section, index) in displaySections"
            :key="section.id"
            :section="section"
            :default-target="config.defaultTarget"
            :section-index="index"
            :searching="searching"
          />
        </div>

        <DashboardEmpty
          v-if="displaySections.length === 0"
          :searching="searching"
          @clear="searchQuery = ''"
        />
      </main>

      <footer
        class="mt-8 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-border pt-3.5 text-[0.75rem] text-text-muted sm:mt-10 sm:pt-4"
      >
        <p class="m-0">{{ footerText }}</p>
        <p
          class="m-0 inline-flex cursor-default items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-1 tabular-nums"
          :title="visitorTooltip"
        >
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="visitorIp ? 'bg-success' : 'bg-text-faint'"
            aria-hidden="true"
          />
          <Icon name="fa6-solid:earth-americas" class="text-[12px]" aria-hidden="true" />
          <span>{{ visitorIp ? `Visitor IP ${visitorIp}` : 'Visitor IP unavailable' }}</span>
        </p>
      </footer>
    </template>
  </div>
</template>
