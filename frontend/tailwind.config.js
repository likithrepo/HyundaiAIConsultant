/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        hyundai: {
          obsidian: '#061325',
          deep: '#071F3D',
          navy: '#002C5F',
          blue: '#00AAD2',
          active: '#007FA8',
          sky: '#EAF5F9',
          ice: '#F0F6FA',
          sand: '#F6F3F2',
          surface: '#F4F6F9',
          line: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        xs: '0 1px 2px rgba(6, 19, 37, 0.04)',
        card: '0 1px 3px rgba(6, 19, 37, 0.05), 0 6px 20px rgba(0, 44, 95, 0.035)',
        hover: '0 6px 24px rgba(0, 44, 95, 0.08), 0 2px 6px rgba(6, 19, 37, 0.04)',
        elevated: '0 16px 40px -10px rgba(6, 19, 37, 0.14), 0 4px 12px rgba(0, 44, 95, 0.06)',
        glow: '0 8px 24px -6px rgba(0, 127, 168, 0.35)',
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
