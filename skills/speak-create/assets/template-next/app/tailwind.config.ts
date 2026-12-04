export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '@@BRAND_COLOR@@',
          50: '@@BRAND_50@@',
          100: '@@BRAND_100@@',
          200: '@@BRAND_200@@',
          700: '@@BRAND_700@@',
        },
        paper: '#f8fafc',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        target: ['var(--font-target)'],
      },
    },
  },
  plugins: [],
};
