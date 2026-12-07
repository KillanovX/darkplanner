import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#090B0F',
          900: '#0E1117',
          850: '#131720',
          800: '#181D28',
          700: '#232A3A',
        },
        accent: {
          500: '#7C5CFF',
          400: '#957BFF',
          600: '#6544E8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
