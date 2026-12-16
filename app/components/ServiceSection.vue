<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { DashboardSection, DefaultLinkTarget } from '../../shared/types/dashboard'

const props = defineProps<{
  section: DashboardSection
  defaultTarget: DefaultLinkTarget
  sectionIndex: number
  searching: boolean
}>()

const headingId = computed(() => `group-heading-${props.section.id}`)
const panelId = computed(() => `group-panel-${props.section.id}`)
const storageKey = computed(() => `dash42:collapsed:${props.section.id}`)
const indexLabel = computed(() => String(props.sectionIndex + 1).padStart(2, '0'))

// Start from the server-rendered configuration state, then restore the
// visitor's saved state after hydration to keep SSR and client markup aligned.
const isCollapsed = ref(Boolean(props.section.collapsed))
let collapsedBeforeSearch: boolean | null = null

onMounted(() => {
  try {
    const stored = localStorage.getItem(storageKey.value)
    if (stored === '1' || stored === '0') isCollapsed.value = stored === '1'
  } catch {
    // Storage can be unavailable in private browsing.
  }
})

watch(
  () => props.searching,
  (searching, wasSearching) => {
    if (searching && !wasSearching) {
      collapsedBeforeSearch = isCollapsed.value
      isCollapsed.value = false
    } else if (!searching && wasSearching && collapsedBeforeSearch !== null) {
      isCollapsed.value = collapsedBeforeSearch
      collapsedBeforeSearch = null
    }
  },
  { immediate: true },
)

function toggle(): void {
  isCollapsed.value = !isCollapsed.value
  try {
    localStorage.setItem(storageKey.value, isCollapsed.value ? '1' : '0')
  } catch {
    // The collapsed state is a convenience; failing to persist it is harmless.
  }
}
</script>

<template>
  <section class="first:mt-0 mt-[30px] sm:mt-9" :aria-labelledby="headingId">
    <div>
      <h2 :id="headingId" class="m-0">
        <button
          type="button"
          class="group flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-0 bg-transparent p-0 py-1 text-left text-text sm:gap-3"
          :aria-expanded="!isCollapsed"
          :aria-controls="panelId"
          @click="toggle"
        >
          <span
            class="w-[22px] flex-none font-mono text-[0.7rem] font-semibold tracking-[0.06em] text-accent sm:w-[26px]"
            aria-hidden="true"
          >
            {{ indexLabel }}
          </span>
          <Icon
            v-if="section.icon"
            :name="section.icon"
            class="text-[20px] text-accent"
            aria-hidden="true"
          />
          <span
            class="text-[clamp(1.08rem,1.8vw,1.26rem)] font-semibold leading-[1.25] tracking-[-0.022em] transition-colors duration-200 group-hover:text-accent"
          >
            {{ section.title }}
          </span>
          <span
            class="ml-0.5 inline-flex h-6 min-w-7 items-center justify-center rounded-full border border-border bg-surface-subtle px-2 text-[0.72rem] font-semibold leading-none text-text-muted tabular-nums"
            :aria-label="`${section.items.length} services`"
          >
            {{ section.items.length }}
          </span>
          <Icon
            name="fa6-solid:chevron-down"
            class="ml-auto text-[18px] text-text-faint transition duration-200 group-hover:text-accent"
            :class="{ '-rotate-90': isCollapsed }"
            aria-hidden="true"
          />
        </button>
      </h2>
      <p
        v-if="section.description"
        class="mb-0 ml-0 mt-1.5 text-[0.84rem] leading-[1.5] text-text-muted sm:ml-[38px]"
      >
        {{ section.description }}
      </p>
    </div>

    <div
      v-show="!isCollapsed"
      :id="panelId"
      class="mt-3.5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-3 sm:mt-4 sm:gap-3.5"
    >
      <ServiceCard
        v-for="item in section.items"
        :key="item.id"
        :item="item"
        :default-target="defaultTarget"
      />
    </div>
  </section>
</template>
