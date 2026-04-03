/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/frontend/src/**/*.{html,js,svelte,ts}'],
  theme: {
    extend: {
      colors: {
        base: {
          DEFAULT: '#0A0A0F',
          surface: '#111118',
          elevated: '#1A1A24'
        },
        primary: {
          DEFAULT: '#6EE7B7'
        },
        accent: {
          DEFAULT: '#818CF8'
        },
        danger: {
          DEFAULT: '#F87171'
        },
        warning: {
          DEFAULT: '#FBBF24'
        },
        success: {
          DEFAULT: '#34D399'
        },
        text: {
          body: '#E8E8F0',
          muted: '#A0A0B8',
          highlight: '#6EE7B7'
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'monospace'],
        sans: ['DM Sans', 'sans-serif']
      }
    }
  }
};
