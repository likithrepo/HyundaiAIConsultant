/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        hyundai: {
          obsidian: '#010A1A',
          midnight: '#02122B',
          deep: '#032559',
          navy: '#003580',
          blue: '#00C2F5',
          active: '#0095D6',
          ev: '#00B0C2',
          nline: '#F52B20',
          sky: '#C9ECFC',
          ice: '#D8EFFD',
          sand: '#F5EFEA',
          surface: '#E2F0FC',
          line: '#A8CDE9',
          muted: '#334E68',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        xs: '0 1px 2px rgba(6, 19, 37, 0.04)',
        card: '0 2px 4px rgba(0, 44, 105, 0.06), 0 8px 22px rgba(0, 88, 165, 0.07)',
        hover: '0 10px 28px -4px rgba(0, 56, 130, 0.16), 0 3px 8px rgba(0, 142, 196, 0.12)',
        elevated: '0 20px 44px -10px rgba(0, 44, 105, 0.22), 0 6px 14px rgba(0, 142, 196, 0.12)',
        glow: '0 10px 26px -6px rgba(0, 142, 196, 0.50)',
      },
      keyframes: {
        fadeSlideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(24px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fadeSlideUp 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'slide-right': 'slideInRight 0.25s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'fade-in': 'fadeIn 0.2s ease-out forwards',
      },
    },
  },
  plugins: [],
};
