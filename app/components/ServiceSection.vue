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
  <section
    class="mb-[18px] min-w-0 break-inside-avoid sm:mb-[22px] last:mb-0"
    :class="{ 'service-section-themed': Boolean(section.color) }"
    :style="section.color ? { '--section-color': section.color } : undefined"
    :aria-labelledby="headingId"
  >
    <div>
      <h2 :id="headingId" class="m-0">
        <button
          type="button"
          class="group flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent p-0 py-0.5 text-left text-text sm:gap-2.5"
          :aria-expanded="!isCollapsed"
          :aria-controls="panelId"
          @click="toggle"
        >
          <span
            class="w-[20px] flex-none font-mono text-[0.64rem] font-semibold tracking-[0.06em] text-accent sm:w-[24px]"
            aria-hidden="true"
          >
            {{ indexLabel }}
          </span>
          <Icon
            v-if="section.icon"
            :name="section.icon"
            class="text-[17px] text-accent"
            aria-hidden="true"
          />
          <span
            class="text-[0.98rem] font-semibold leading-[1.2] tracking-[-0.02em] transition-colors duration-200 group-hover:text-accent sm:text-[1.06rem]"
          >
            {{ section.title }}
          </span>
          <span
            class="inline-flex h-5 min-w-6 items-center justify-center rounded-full border border-border bg-surface-subtle px-1.5 text-[0.66rem] font-semibold leading-none text-text-muted tabular-nums"
            :aria-label="`${section.items.length} services`"
          >
            {{ section.items.length }}
          </span>
          <span
            v-if="section.description"
            class="ml-1 hidden min-w-0 flex-1 truncate text-[0.76rem] leading-[1.3] text-text-muted md:block"
          >
            {{ section.description }}
          </span>
          <Icon
            name="fa6-solid:chevron-down"
            class="ml-auto flex-none text-[14px] text-text-faint transition duration-200 group-hover:text-accent"
            :class="{ '-rotate-90': isCollapsed }"
            aria-hidden="true"
          />
        </button>
      </h2>
      <p
        v-if="section.description"
        class="mb-0 ml-[28px] mt-0.5 text-[0.78rem] leading-[1.45] text-text-muted sm:ml-[34px] md:hidden"
      >
        {{ section.description }}
      </p>
    </div>

    <div
      v-show="!isCollapsed"
      :id="panelId"
      class="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-2 sm:mt-3 sm:gap-2.5"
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
