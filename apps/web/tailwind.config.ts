import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        bg: '#070B14',
        navy: '#070B14',
        sidebar: '#0B1220',
        surface: '#101A2B',
        panel: '#101A2B',
        'panel-alt': '#152239',
        borderc: '#24344D',
        primary: '#168BFF',
        cyan: '#21C7F3',
        emergency: '#FF465A',
        warning: '#FFB547',
        success: '#21D6A0',
        canvas: '#070B14',
        ink: '#F3F7FF',
        muted: '#8FA4C0',
      },
      boxShadow: {
        glow: '0 0 20px rgba(22, 139, 255, 0.16)',
        'glow-red': '0 0 18px rgba(255, 70, 90, 0.28)',
        'glow-cyan': '0 0 18px rgba(33, 199, 243, 0.25)',
      },
    },
  },
  plugins: [],
};

export default config;
