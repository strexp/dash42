<script setup lang="ts">
import { computed } from 'vue'
import { useClipboard } from '@vueuse/core'
import type { DashboardItem, DefaultLinkTarget } from '../../shared/types/dashboard'

const props = defineProps<{
  item: DashboardItem
  defaultTarget: DefaultLinkTarget
}>()

const { copy, copied } = useClipboard({ legacy: true, copiedDuring: 1800 })

const isClipboard = computed(() => props.item.target === 'clipboard')
const opensInNewTab = computed(
  () => !isClipboard.value && (props.item.target ?? props.defaultTarget) === 'newtab',
)
const copyValue = computed(() => props.item.copy ?? props.item.url ?? '')
const itemInitial = computed(
  () => Array.from(props.item.title.trim())[0]?.toLocaleUpperCase() ?? '?',
)

const actionIconName = computed(() => {
  if (!isClipboard.value) return 'fa6-solid:arrow-up-right-from-square'
  return copied.value ? 'fa6-solid:check' : 'fa6-solid:copy'
})

const actionToneClass = computed(() => {
  if (copied.value) return 'border-transparent bg-success-soft text-success'
  return 'border-transparent text-text-faint group-hover:border-icon-border group-hover:bg-accent-soft group-hover:text-accent'
})

const accessibleLabel = computed(() => {
  const description = props.item.description ? `: ${props.item.description}` : ''
  if (isClipboard.value) return `Copy the address for ${props.item.title}${description}`
  const destination = opensInNewTab.value ? 'Opens in a new tab.' : 'Opens in the current tab.'
  return `${props.item.title}${description}. ${destination}`
})

const liveMessage = computed(() =>
  copied.value && isClipboard.value ? `Copied ${copyValue.value}` : '',
)

async function handleClick(event: MouseEvent): Promise<void> {
  if (!isClipboard.value) return
  event.preventDefault()
  await copy(copyValue.value)
}
</script>

<template>
  <component
    :is="isClipboard ? 'button' : 'a'"
    class="service-card group no-underline"
    :type="isClipboard ? 'button' : undefined"
    :href="isClipboard ? undefined : item.url"
    :target="opensInNewTab ? '_blank' : undefined"
    :rel="opensInNewTab ? 'noopener noreferrer' : undefined"
    :title="isClipboard ? (copied ? 'Copied' : 'Click to copy') : item.url"
    :aria-label="accessibleLabel"
    @click="handleClick"
  >
    <span
      class="icon-tile h-9 w-9 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-1 sm:h-10 sm:w-10"
    >
      <Icon
        v-if="item.icon"
        :name="item.icon"
        class="text-[20px] sm:text-[22px]"
        aria-hidden="true"
      />
      <span v-else class="text-[20px] font-bold leading-none sm:text-[22px]" aria-hidden="true">
        {{ itemInitial }}
      </span>
    </span>

    <span class="flex min-w-0 flex-1 flex-col gap-px">
      <component
        :is="isClipboard ? 'span' : 'h3'"
        class="m-0 break-words text-[0.875rem] font-semibold leading-[1.25] tracking-[-0.012em] sm:text-[0.9rem]"
      >
        {{ item.title }}
      </component>
      <component
        :is="isClipboard ? 'span' : 'p'"
        v-if="item.description"
        class="m-0 line-clamp-2 break-words text-[0.75rem] leading-[1.4] text-text-muted sm:text-[0.765rem]"
      >
        {{ item.description }}
      </component>
    </span>

    <span
      class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition duration-200"
      :class="actionToneClass"
      aria-hidden="true"
    >
      <Icon :name="actionIconName" class="text-[13px]" aria-hidden="true" />
    </span>

    <span class="sr-only" aria-live="polite">{{ liveMessage }}</span>
  </component>
</template>
