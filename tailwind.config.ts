import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          ink: '#0B1B33',
          inkDeep: '#071326',
          indigo: '#3B5BDB',
          indigoLight: '#91A7FF',
          teal: '#0B7285',
          tealLight: '#66D9E8',
          amber: '#9A4608',
          coral: '#C2410C',
          coralLight: '#FFA94D',
        },
        surface: {
          canvas: '#F6F8FC',
          card: '#FFFFFF',
          subtle: '#EEF2F8',
          border: '#DCE3EE',
        },
        ink: {
          primary: '#0F1D33',
          secondary: '#46546B',
          muted: '#5A687D',
          inverse: '#F8FAFC',
        },
      },
      fontSize: {
        hero: ['2.5rem', { lineHeight: '1.15', letterSpacing: '-0.03em' }],
        display: ['1.75rem', { lineHeight: '1.25', letterSpacing: '-0.02em' }],
        section: ['1.25rem', { lineHeight: '1.35', letterSpacing: '-0.01em' }],
        'body-sm': ['0.875rem', { lineHeight: '1.65' }],
      },
      borderRadius: {
        card: '1rem',
        panel: '1.25rem',
        pill: '9999px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(11, 27, 51, 0.05), 0 8px 24px rgba(11, 27, 51, 0.04)',
        lift: '0 8px 24px rgba(11, 27, 51, 0.10), 0 2px 6px rgba(11, 27, 51, 0.06)',
        hero: '0 24px 48px rgba(7, 19, 38, 0.28)',
      },
      backgroundImage: {
        'editorial-grid':
          'linear-gradient(to right, rgba(11, 27, 51, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 27, 51, 0.05) 1px, transparent 1px)',
        'editorial-hero':
          'radial-gradient(circle at 82% 18%, rgba(59, 91, 219, 0.45), transparent 42%), radial-gradient(circle at 12% 88%, rgba(11, 114, 133, 0.35), transparent 46%), linear-gradient(135deg, #0B1B33 0%, #071326 100%)',
        'editorial-glow':
          'linear-gradient(90deg, rgba(59, 91, 219, 0.12), rgba(11, 114, 133, 0.10), rgba(154, 70, 8, 0.08))',
      },
    },
  },
  plugins: [],
} satisfies Config
