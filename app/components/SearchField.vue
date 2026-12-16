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
      class="pointer-events-none absolute left-[19px] z-[1] text-[20px] text-text-faint transition-colors duration-200 group-focus-within:text-accent"
      aria-hidden="true"
    />
    <input
      ref="inputElement"
      class="h-[54px] w-full rounded-[19px] border border-border bg-search-bg pr-[52px] pl-[52px] text-[0.92rem] font-medium text-text shadow-card outline-none backdrop-blur-lg transition duration-200 placeholder:text-text-faint focus:border-accent focus:bg-surface-hover sm:h-[58px] sm:text-[0.96rem]"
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
      class="absolute right-[13px] inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border border-transparent bg-surface-subtle text-text-muted transition duration-200 hover:bg-accent-soft hover:text-accent"
      aria-label="Clear search"
      title="Clear search (Esc)"
      @click="clear()"
    >
      <Icon name="fa6-solid:xmark" class="text-[15px]" aria-hidden="true" />
    </button>
    <kbd
      v-else
      class="absolute right-4 hidden h-7 min-w-7 items-center justify-center rounded-[9px] border border-border bg-surface-subtle px-2 font-mono text-[0.75rem] leading-none text-text-faint sm:inline-flex"
      aria-hidden="true"
    >
      /
    </kbd>
  </div>
</template>
