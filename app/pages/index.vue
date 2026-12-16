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
  <div class="mx-auto w-full max-w-[1180px] px-[18px] pb-9 pt-7 sm:px-7 sm:pb-11 sm:pt-10">
    <DashboardSkeleton v-if="loading" />

    <section
      v-else-if="loadError !== null"
      class="mx-auto mt-[12vh] flex max-w-[680px] flex-col items-start rounded-[28px] border border-border bg-surface p-[clamp(28px,5vw,44px)] shadow-strong"
      role="alert"
    >
      <span
        class="mb-[22px] inline-flex h-14 w-14 items-center justify-center rounded-[18px] bg-accent-soft text-accent"
        aria-hidden="true"
      >
        <Icon name="fa6-solid:triangle-exclamation" class="text-[26px]" aria-hidden="true" />
      </span>
      <p class="eyebrow mb-2">Configuration error</p>
      <h1 class="m-0 text-[clamp(1.7rem,4vw,2.25rem)] font-bold leading-[1.15] tracking-[-0.035em]">
        The dashboard is temporarily unavailable
      </h1>
      <p class="mb-0 mt-3.5 break-words text-[0.94rem] leading-[1.7] text-text-soft">
        {{ loadError }}
      </p>
      <button type="button" class="btn-primary mt-6" @click="retry">
        <Icon name="fa6-solid:rotate-right" class="text-[17px]" aria-hidden="true" />
        Retry
      </button>
      <p class="mb-0 mt-[18px] text-[0.8rem] leading-[1.75] text-text-muted">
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
      <header class="flex items-start justify-between gap-3.5 sm:gap-6 sm:pt-2">
        <div class="flex min-w-0 items-start gap-3 sm:items-center sm:gap-[22px]">
          <span
            class="inline-flex h-[52px] w-[52px] flex-none items-center justify-center rounded-[17px] text-accent-contrast [background:linear-gradient(145deg,var(--accent),var(--accent-deep))] sm:h-[76px] sm:w-[76px] sm:rounded-3xl"
          >
            <Icon v-if="config.icon" :name="config.icon" class="text-[34px]" aria-hidden="true" />
            <span v-else class="text-[34px] font-bold leading-none" aria-hidden="true">
              {{ siteInitial }}
            </span>
          </span>
          <div class="min-w-0">
            <p class="eyebrow">
              <span
                class="hidden h-px w-4 bg-current opacity-70 sm:block sm:w-[22px]"
                aria-hidden="true"
              />
              Service directory
            </p>
            <h1
              class="mb-0 mt-1.5 break-words text-[clamp(1.9rem,8vw,2.6rem)] font-bold leading-[1.02] tracking-[-0.04em] [text-wrap:balance] sm:mt-2 sm:text-[clamp(2.2rem,5vw,3.75rem)] sm:tracking-[-0.05em]"
            >
              {{ config.title }}
            </h1>
            <p
              v-if="config.description"
              class="mb-0 mt-2.5 max-w-[62ch] text-[0.93rem] leading-[1.65] text-text-soft [text-wrap:pretty] sm:mt-3.5 sm:text-[clamp(0.95rem,1.4vw,1.06rem)]"
            >
              {{ config.description }}
            </p>
          </div>
        </div>
        <ClientOnly>
          <ThemeToggle />
          <template #fallback>
            <span
              class="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full border border-border bg-surface sm:w-[86px]"
              aria-hidden="true"
            />
          </template>
        </ClientOnly>
      </header>

      <div class="mt-[26px] flex flex-col gap-3 sm:mt-[34px] sm:flex-row sm:items-center sm:gap-5">
        <SearchField v-model="searchQuery" />
        <p
          class="m-0 flex-none pl-1 text-[0.8rem] font-medium text-text-muted tabular-nums sm:whitespace-nowrap sm:pl-0"
          role="status"
          aria-live="polite"
        >
          {{ summaryText }}
        </p>
      </div>

      <main class="mt-7 sm:mt-[38px]" aria-label="Services">
        <ServiceSection
          v-for="(section, index) in displaySections"
          :key="section.id"
          :section="section"
          :default-target="config.defaultTarget"
          :section-index="index"
          :searching="searching"
        />

        <DashboardEmpty
          v-if="displaySections.length === 0"
          :searching="searching"
          @clear="searchQuery = ''"
        />
      </main>

      <footer
        class="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t border-border pt-[18px] text-[0.8rem] text-text-muted sm:mt-[54px] sm:pt-[22px]"
      >
        <p class="m-0">{{ footerText }}</p>
        <p
          class="m-0 inline-flex cursor-default items-center gap-2 rounded-full border border-border bg-surface-subtle px-3 py-[7px] tabular-nums"
          :title="visitorTooltip"
        >
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="visitorIp ? 'bg-success' : 'bg-text-faint'"
            aria-hidden="true"
          />
          <Icon name="fa6-solid:earth-americas" class="text-[14px]" aria-hidden="true" />
          <span>{{ visitorIp ? `Visitor IP ${visitorIp}` : 'Visitor IP unavailable' }}</span>
        </p>
      </footer>
    </template>
  </div>
</template>
