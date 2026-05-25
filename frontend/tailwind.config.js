/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: {
                    50:  '#F5F0FF',
                    100: '#EDE3FF',
                    200: '#D8C2FF',
                    300: '#BC9AFF',
                    400: '#9F70F5',
                    500: '#7C4DEE',
                    600: '#6B46C1',
                    700: '#5535A6',
                    800: '#3F2680',
                    900: '#2A1955',
                    950: '#170B33',
                },
                canvas: {
                    DEFAULT: '#0F0A1A',
                    elevated: '#1A1230',
                    raised:   '#221838',
                    border:   '#2D1F4A',
                },
                accent: {
                    success: '#10B981',
                    warn:    '#F59E0B',
                    danger:  '#EF4444',
                    info:    '#3B82F6',
                },
            },
            fontFamily: {
                sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
            },
            boxShadow: {
                'glow-violet': '0 0 24px -4px rgba(107, 70, 193, 0.45)',
                'card-dark':   '0 4px 16px -2px rgba(0, 0, 0, 0.4)',
            },
            borderRadius: {
                'mxl': '14px',
            },
        },
    },
    plugins: [],
}
