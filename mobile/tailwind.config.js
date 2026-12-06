/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        canvas:  '#F9F7F4',
        surface: '#FFFFFF',
        elevated:'#FDFCFB',
        brand: {
          DEFAULT: '#2C4A35',
          muted:   '#3D6347',
          subtle:  '#EAF0EC',
          fg:      '#FFFFFF',
        },
        gold: {
          DEFAULT: '#C5A55A',
          subtle:  '#F7F0E3',
        },
        ink: {
          DEFAULT: '#1A1A17',
          muted:   '#5C5750',
          faint:   '#A8A29E',
          inverse: '#FDFCFB',
        },
        line: {
          DEFAULT: '#E8E3DC',
          subtle:  '#F0EDE8',
        },
        up:   { DEFAULT: '#2D6E4E', bg: '#EBF4EF' },
        down: { DEFAULT: '#B53A2F', bg: '#FAECEA' },
        warn: { DEFAULT: '#C17F3A', bg: '#FDF3E7' },
        info: { DEFAULT: '#2C5F8A', bg: '#EAF1F9' },
      },
      fontSize: {
        hero:    [36, { lineHeight: 42 }],
        display: [28, { lineHeight: 34 }],
        title:   [22, { lineHeight: 28 }],
        heading: [17, { lineHeight: 24 }],
        body:    [15, { lineHeight: 22 }],
        label:   [13, { lineHeight: 18 }],
        caption: [12, { lineHeight: 16 }],
        micro:   [11, { lineHeight: 14 }],
      },
    },
  },
  plugins: [],
};
