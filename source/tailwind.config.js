/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { ink: '#0A0A0A', brand: '#FF5C1F', mute: '#A8A8A8', line: '#262626', card: '#121212' },
      fontFamily: { display: ['Anton', 'Impact', 'Haettenschweiler', 'Arial Narrow Bold', 'sans-serif'] }
    }
  },
  plugins: []
};
