<script setup lang="ts">
import { computed } from 'vue'

const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')
const actionLabel = computed(() => (isDark.value ? 'Switch to light mode' : 'Switch to dark mode'))

function toggleTheme(): void {
  colorMode.preference = isDark.value ? 'light' : 'dark'
}
</script>

<template>
  <button
    type="button"
    class="inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-border bg-surface px-0 text-xs font-semibold tracking-[0.01em] text-text-soft backdrop-blur-md transition duration-200 hover:-translate-y-px hover:border-border-strong hover:bg-surface-hover hover:text-text sm:px-4"
    :aria-label="actionLabel"
    :title="actionLabel"
    @click="toggleTheme"
  >
    <Icon
      :name="isDark ? 'fa6-solid:sun' : 'fa6-solid:moon'"
      class="text-[17px]"
      aria-hidden="true"
    />
    <span class="hidden sm:inline">{{ isDark ? 'Light' : 'Dark' }}</span>
  </button>
</template>
