<template>
  <div class="pt-2 sm:pt-4" role="status" aria-live="polite" aria-busy="true">
    <span class="sr-only">Loading the dashboard…</span>

    <div class="flex items-start gap-4 sm:gap-6">
      <div
        class="h-[58px] w-[58px] flex-none animate-pulse rounded-[19px] bg-skeleton-base sm:h-[72px] sm:w-[72px] sm:rounded-[23px]"
      />
      <div class="flex flex-1 flex-col gap-3 pt-1">
        <div class="h-3 w-[92px] animate-pulse rounded-full bg-skeleton-base" />
        <div
          class="h-[38px] w-[90%] animate-pulse rounded-[14px] bg-skeleton-base sm:h-12 sm:w-[min(70%,460px)]"
        />
        <div class="h-5 w-[86%] max-w-[620px] animate-pulse rounded-lg bg-skeleton-base" />
        <div class="h-4 w-[42%] max-w-[280px] animate-pulse rounded-lg bg-skeleton-base" />
      </div>
      <div
        class="hidden h-11 w-[86px] flex-none animate-pulse rounded-full bg-skeleton-base sm:block"
      />
    </div>

    <div class="mt-7 h-[54px] animate-pulse rounded-[19px] bg-skeleton-base sm:mt-8 sm:h-[58px]" />

    <div v-for="group in 3" :key="group" class="mt-[30px] sm:mt-[38px]">
      <div class="h-6 w-[190px] animate-pulse rounded-[9px] bg-skeleton-base" />
      <div
        class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-3 sm:gap-3.5"
      >
        <div
          v-for="card in 4"
          :key="card"
          class="h-[86px] animate-pulse rounded-[18px] bg-skeleton-base sm:h-[92px] sm:rounded-[20px]"
        />
      </div>
    </div>
  </div>
</template>
