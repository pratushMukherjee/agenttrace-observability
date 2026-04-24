import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'trace-bg': '#0b0d10',
        'trace-panel': '#13171b',
        'trace-accent': '#7f5af0',
        'trace-muted': '#94a1b2',
      },
    },
  },
  plugins: [],
};

export default config;
