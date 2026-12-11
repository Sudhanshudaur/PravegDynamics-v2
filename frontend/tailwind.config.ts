import type { Config } from 'tailwindcss'
import forms from '@tailwindcss/forms'

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ---- Brand palette (from the design spec) ----
        navy:   { DEFAULT: '#235078', light: '#2d6499' },
        cobalt: { DEFAULT: '#1482A5', light: '#1a9ec7' },
        pale:   '#B4D3E2',
        mist:   '#D1E0E5',

        // ---- Dark theme surfaces ----
        canvas:  '#0B1B26',
        surface: 'rgba(20,40,52,0.72)',

        // ---- Verdict colours ----
        margin:       '#2FB38A',
        tight:        '#E0A526',
        unreachable:  '#E5604F',

        // ---- Text ----
        primary: '#E8F1F5',
        muted:   '#8FA9B6'
      },
      fontFamily: {
        sans:  ['Inter var', 'Inter', 'system-ui', 'sans-serif'],
        mono:  ['JetBrains Mono', 'Fira Code', 'monospace']
      },
      borderRadius: {
        card: '16px',
        pill: '999px'
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem'
      },
      backdropBlur: {
        panel: '16px'
      },
      boxShadow: {
        panel: '0 4px 32px rgba(0,0,0,0.4), 0 1px 0 rgba(180,211,226,0.08) inset',
        card:  '0 2px 16px rgba(0,0,0,0.3)'
      },
      transitionDuration: {
        fast: '200ms',
        base: '300ms',
        slow: '350ms'
      }
    }
  },
  plugins: [forms]
}

export default config
