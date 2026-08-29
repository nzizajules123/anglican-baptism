/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        parchment: {
          50: '#FBF8F1',
          100: '#F5EFE0',
          200: '#EBE0C8',
        },
        ink: {
          DEFAULT: '#252118',
          light: '#4A4536',
        },
        navy: {
          DEFAULT: '#1B2A45',
          light: '#2B3E5E',
          dark: '#101B2E',
        },
        gold: {
          DEFAULT: '#B8933A',
          light: '#D4B466',
          dark: '#8C6D26',
        },
        wine: {
          DEFAULT: '#6B1F2A',
          light: '#8A2C3A',
        },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'serif'],
        body: ['"Source Serif 4"', 'Georgia', 'serif'],
        sans: ['"Inter"', 'sans-serif'],
      },
      backgroundImage: {
        'grain': "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.035'/%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
};
