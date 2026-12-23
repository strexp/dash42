<template>
  <div role="status" aria-live="polite" aria-busy="true">
    <span class="sr-only">Loading the dashboard…</span>

    <div class="flex items-start gap-3 sm:gap-4">
      <div
        class="h-11 w-11 flex-none animate-pulse rounded-[14px] bg-skeleton-base sm:h-[52px] sm:w-[52px] sm:rounded-[17px]"
      />
      <div class="flex flex-1 flex-col gap-2 pt-0.5">
        <div class="h-2.5 w-[84px] animate-pulse rounded-full bg-skeleton-base" />
        <div
          class="h-7 w-[86%] animate-pulse rounded-[10px] bg-skeleton-base sm:h-8 sm:w-[min(60%,360px)]"
        />
        <div class="h-4 w-[82%] max-w-[520px] animate-pulse rounded-md bg-skeleton-base" />
        <div class="h-3 w-[38%] max-w-[240px] animate-pulse rounded-md bg-skeleton-base" />
      </div>
      <div
        class="hidden h-9 w-[74px] flex-none animate-pulse rounded-full bg-skeleton-base sm:block"
      />
    </div>

    <div class="mt-4 h-[42px] animate-pulse rounded-[14px] bg-skeleton-base sm:mt-5 sm:h-[44px]" />

    <div class="mt-[18px] gap-x-7 sm:mt-[22px] 2xl:columns-2">
      <div
        v-for="group in 4"
        :key="group"
        class="mb-[18px] min-w-0 break-inside-avoid sm:mb-[22px]"
      >
        <div class="h-5 w-[170px] animate-pulse rounded-[7px] bg-skeleton-base" />
        <div
          class="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-2 sm:mt-3 sm:gap-2.5"
        >
          <div
            v-for="card in 5"
            :key="card"
            class="h-[62px] animate-pulse rounded-[14px] bg-skeleton-base sm:h-[64px] sm:rounded-[16px]"
          />
        </div>
      </div>
    </div>
  </div>
</template>
