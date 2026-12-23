<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

const model = defineModel<string>({ default: '' })
const inputElement = ref<HTMLInputElement | null>(null)

function handleInput(event: Event): void {
  model.value = (event.target as HTMLInputElement).value
}

function clear(keepFocus = true): void {
  model.value = ''
  if (keepFocus) {
    void nextTick(() => inputElement.value?.focus())
  }
}

function handleGlobalKeydown(event: KeyboardEvent): void {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return

  const target = event.target as HTMLElement | null
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable)
  ) {
    return
  }

  event.preventDefault()
  inputElement.value?.focus()
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
})
</script>

<template>
  <div class="group relative flex min-w-0 flex-1 items-center">
    <Icon
      name="fa6-solid:magnifying-glass"
      class="pointer-events-none absolute left-[14px] z-[1] text-[16px] text-text-faint transition-colors duration-200 group-focus-within:text-accent"
      aria-hidden="true"
    />
    <input
      ref="inputElement"
      class="h-[42px] w-full rounded-[14px] border border-border bg-search-bg pr-[42px] pl-[38px] text-[0.86rem] font-medium text-text shadow-card outline-none backdrop-blur-lg transition duration-200 placeholder:text-text-faint focus:border-accent focus:bg-surface-hover sm:h-[44px] sm:text-[0.9rem]"
      type="text"
      inputmode="search"
      enterkeyhint="search"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      placeholder="Search services…"
      aria-label="Search services"
      :value="model"
      @input="handleInput"
      @keydown.esc.prevent="clear()"
    />
    <button
      v-if="model.length > 0"
      type="button"
      class="absolute right-[7px] inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-transparent bg-surface-subtle text-text-muted transition duration-200 hover:bg-accent-soft hover:text-accent"
      aria-label="Clear search"
      title="Clear search (Esc)"
      @click="clear()"
    >
      <Icon name="fa6-solid:xmark" class="text-[12px]" aria-hidden="true" />
    </button>
    <kbd
      v-else
      class="absolute right-[10px] hidden h-6 min-w-6 items-center justify-center rounded-[7px] border border-border bg-surface-subtle px-1.5 font-mono text-[0.68rem] leading-none text-text-faint sm:inline-flex"
      aria-hidden="true"
    >
      /
    </kbd>
  </div>
</template>
