import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // Relative Pfade: läuft auf Vercel/Netlify (Wurzel) genauso wie auf GitHub Pages (Unterpfad).
  base: './',
  plugins: [
    react(),
    VitePWA({
      // Neue Versionen erst nach Tipp auf „Neu laden“ aktivieren, nie mitten im Training.
      registerType: 'prompt',
      manifest: {
        name: 'GymLog',
        short_name: 'GymLog',
        description: 'Workouts planen und Sätze loggen. Offline, ohne Account.',
        lang: 'de',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#0b0d10',
        background_color: '#0b0d10',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // Erlaubt Zugriffe über Tailscale-Hostnamen (`tailscale serve` für HTTPS-Tests am iPhone).
  server: { allowedHosts: ['.ts.net'] },
  preview: { allowedHosts: ['.ts.net'] },
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
