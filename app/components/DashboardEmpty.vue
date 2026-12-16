<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ searching: boolean }>()
const emit = defineEmits<{ clear: [] }>()

const iconName = computed(() =>
  props.searching ? 'fa6-solid:magnifying-glass' : 'fa6-solid:compass',
)
</script>

<template>
  <div class="flex flex-col items-center justify-center px-6 pb-16 pt-[72px] text-center">
    <span
      class="mb-5 inline-flex h-[76px] w-[76px] -rotate-3 items-center justify-center rounded-[26px] border border-icon-border text-accent [background:var(--icon-bg)]"
      aria-hidden="true"
    >
      <Icon :name="iconName" class="text-[30px]" />
    </span>
    <h2 class="m-0 text-[clamp(1.15rem,2.4vw,1.4rem)] font-semibold tracking-[-0.02em] text-text">
      {{ searching ? 'No matching services' : 'No services to show' }}
    </h2>
    <p class="mb-0 mt-2.5 max-w-[42ch] text-[0.9rem] leading-[1.65] text-text-muted">
      {{
        searching
          ? 'Try a different keyword, or clear the search to see all services.'
          : 'Check the sections in the configuration, or the visitor IP rules that apply to this request.'
      }}
    </p>
    <button v-if="searching" type="button" class="btn-ghost mt-5" @click="emit('clear')">
      Clear search
    </button>
  </div>
</template>
