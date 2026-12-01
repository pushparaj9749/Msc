/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Sora"', '"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        accent: 'var(--accent)',
        accent2: 'var(--accent-2)',
        ink: 'var(--ink)',
        surface: 'var(--surface)',
        panel: 'var(--panel)',
        line: 'var(--line)',
        muted: 'var(--muted)',
      },
      boxShadow: {
        glow: '0 0 40px -8px var(--accent)',
        soft: '0 20px 60px -20px rgba(0,0,0,.8)',
      },
    },
  },
  plugins: [],
};
