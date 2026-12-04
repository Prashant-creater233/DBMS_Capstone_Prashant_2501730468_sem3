/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Figtree', 'system-ui', 'sans-serif'], display: ['"Bricolage Grotesque"', 'Figtree', 'sans-serif'] },
      colors: {
        navy: { 50: '#EEF2FA', 100: '#D9E2F3', 200: '#B3C4E6', 300: '#869FD0', 400: '#5A76B3', 500: '#3E5792', 600: '#2D4174', 700: '#1F3159', 800: '#14234A', 900: '#0B1B3A', 950: '#060F24' },
        electric: { 50: '#EBF1FF', 100: '#D6E3FF', 200: '#ADC7FF', 300: '#7BA3FF', 400: '#4F82FF', 500: '#2F6BFF', 600: '#1B52E6', 700: '#1541B8' },
      },
      boxShadow: { pop: '0 12px 32px -8px rgba(11,27,58,.25)' },
    },
  },
  plugins: [],
};
