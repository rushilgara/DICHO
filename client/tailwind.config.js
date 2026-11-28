/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        dicho: {
          black: '#0D0E11',
          charcoal: '#16181D',
          surface: '#1F222A',
          border: 'rgba(255, 255, 255, 0.08)',
          glass: 'rgba(18, 20, 24, 0.72)',
          offwhite: '#F8F9FA',
          muted: '#8A909D',
          emerald: '#10B981',
          amber: '#F59E0B',
          coral: '#EF4444',
          accent: '#2563EB',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'glass-sm': '0 4px 16px 0 rgba(0, 0, 0, 0.25)',
        'card': '0 1px 3px rgba(0,0,0,0.05), 0 10px 25px -5px rgba(0,0,0,0.04)',
        'card-hover': '0 4px 6px -1px rgba(0,0,0,0.07), 0 20px 30px -10px rgba(0,0,0,0.07)',
      },
      backdropBlur: {
        'xs': '2px',
      },
      animation: {
        'pulse-subtle': 'pulseSubtle 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ripple': 'ripple 2s cubic-bezier(0, 0.2, 0.8, 1) infinite',
        'ripple-delayed': 'ripple 2s cubic-bezier(0, 0.2, 0.8, 1) 0.6s infinite',
      },
      keyframes: {
        pulseSubtle: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        ripple: {
          '0%': { transform: 'scale(0.85)', opacity: '0.8' },
          '100%': { transform: 'scale(1.7)', opacity: '0' },
        }
      }
    },
  },
  plugins: [],
}
