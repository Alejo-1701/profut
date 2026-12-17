/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        primary: '#93000B',
        'primary-container': '#B91C1C',
        secondary: '#006A63',
        'secondary-container': '#99EFE5',
        surface: '#FBF9F6',
        'surface-dim': '#DBDAD7',
        'surface-bright': '#FFFFFF',
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#F5F3F0',
        'surface-container': '#EFEEEB',
        'surface-container-high': '#EAE8E5',
        'surface-container-highest': '#E4E2DF',
        'on-surface': '#1B1C1A',
        'on-surface-variant': '#5B403D',
        outline: '#8F6F6C',
        'outline-variant': '#E4BEB9',
        'pitch-turf': '#1E5638',
        'pitch-line': '#E6F2EB',
        'heat-high': '#DC2626',
        'heat-mid': '#F59E0B',
        'heat-low': '#0F766E',
        success: '#15803D',
        warning: '#B45309',
      },
      fontFamily: {
        headline: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
