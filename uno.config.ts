import { defineConfig, presetWind3 } from 'unocss'

export default defineConfig({
  presets: [presetWind3()],
  theme: {
    colors: {
      bg: 'var(--bg)',
      surface: {
        DEFAULT: 'var(--surface)',
        hover: 'var(--surface-hover)',
        solid: 'var(--surface-solid)',
        subtle: 'var(--surface-subtle)',
      },
      border: {
        DEFAULT: 'var(--border)',
        strong: 'var(--border-strong)',
      },
      text: {
        DEFAULT: 'var(--text)',
        soft: 'var(--text-soft)',
        muted: 'var(--text-muted)',
        faint: 'var(--text-faint)',
      },
      accent: {
        DEFAULT: 'var(--accent)',
        deep: 'var(--accent-deep)',
        soft: 'var(--accent-soft)',
        contrast: 'var(--accent-contrast)',
      },
      success: {
        DEFAULT: 'var(--success)',
        soft: 'var(--success-soft)',
      },
      warning: 'var(--warning)',
      icon: {
        border: 'var(--icon-border)',
      },
      'search-bg': 'var(--search-bg)',
      'skeleton-base': 'var(--skeleton-base)',
    },
    fontFamily: {
      sans: 'var(--font-sans)',
      mono: 'var(--font-mono)',
    },
    boxShadow: {
      card: 'var(--shadow-card)',
      'card-hover': 'var(--shadow-card-hover)',
      strong: 'var(--shadow-strong)',
    },
  },
  shortcuts: {
    btn: 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-transparent px-5 text-sm font-semibold leading-none transition duration-200 disabled:cursor-progress disabled:opacity-60',
    'btn-primary': 'btn bg-accent text-accent-contrast hover:brightness-105',
    'btn-ghost':
      'btn border-border bg-surface text-text-soft hover:border-border-strong hover:bg-surface-hover hover:text-text',
    'icon-tile':
      'inline-flex shrink-0 items-center justify-center rounded-[15px] border border-icon-border text-accent [background:var(--icon-bg)]',
    eyebrow:
      'flex items-center gap-2.5 text-[0.7rem] font-bold uppercase leading-tight tracking-[0.18em] text-accent',
    'service-card':
      'relative flex min-h-[86px] w-full min-w-0 cursor-pointer items-center gap-3 overflow-hidden rounded-[18px] border border-border bg-surface p-3.5 text-left text-text shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:bg-surface-hover hover:shadow-card-hover sm:min-h-[92px] sm:gap-3.5 sm:rounded-[20px] sm:p-4',
  },
})
