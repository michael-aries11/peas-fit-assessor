/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        peas: {
          green: '#2D6A4F',
          light: '#52B788',
          pale: '#D8F3DC',
          dark: '#1B4332',
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
