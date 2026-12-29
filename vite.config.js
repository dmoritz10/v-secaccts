import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';
import { VitePWA } from 'vite-plugin-pwa';
import Vuetify, { transformAssetUrls } from 'vite-plugin-vuetify';

function mdiWoff2Only() {
  return {
    name: 'mdi-woff2-only',
    enforce: 'pre',

    transform(code, id) {
      if (!id.includes('@mdi/font/css/materialdesignicons')) {
        return;
      }

      return code.replace(
        /@font-face\s*\{[^}]*\}/,
        `@font-face {
          font-family: "Material Design Icons";
          src: url("../fonts/materialdesignicons-webfont.woff2") format("woff2");
          font-weight: normal;
          font-style: normal;
          font-display: block;
        }`
      );
    },
  };
}

export default defineConfig({
  optimizeDeps: {
    include: [
      'vuetify',
      'vuetify/components',
      'vuetify/directives',
      'dayjs',
      'dayjs/plugin/utc',
      'dayjs/plugin/relativeTime',
      'dayjs/plugin/isBetween',
      'dayjs/plugin/isSameOrAfter',
      'dayjs/plugin/isSameOrBefore',
    ],
  },
  plugins: [
    vue({
      template: { transformAssetUrls },
    }),
    vueDevTools(),
    Vuetify({
      // keep autoImport: true for Vuetify internal components (like v-btn)
      // but the general 'Components()' scanner is removed below.
      autoImport: true,
    }),
    VitePWA({
      registerType: 'autoUpdate', // Automatically update service worker
      devOptions: {
        enabled: false,
      },
      includeAssets: [
        '/icon-72x72.png',
        '/icon-96x96.png',
        '/icon-128x128.png',
        '/icon-144x144.png',
        '/icon-152x152.png',
        '/icon-192x192.png',
        '/icon-384x384.png',
        '/icon-512x512.png',
      ],
      manifest: {
        id: '/v-secaccts',
        name: 'Accounts Companion',
        short_name: 'Accounts',
        description: 'Accounts Companion',
        theme_color: '#f9f9f9',
        background_color: '#f9f9f9',
        orientation: 'portrait-primary',
        start_url: '/',
        display: 'standalone',
        icons: [
          { src: '/icon-72x72.png', sizes: '72x72', type: 'image/png' },
          { src: '/icon-96x96.png', sizes: '96x96', type: 'image/png' },
          { src: '/icon-128x128.png', sizes: '128x128', type: 'image/png' },
          { src: '/icon-144x144.png', sizes: '144x144', type: 'image/png' },
          { src: '/icon-152x152.png', sizes: '152x152', type: 'image/png' },
          { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-384x384.png', sizes: '384x384', type: 'image/png' },
          { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5 MiB, up from default 2 MiB
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/firestore\.googleapis\.com\/.*/i,
            handler: 'NetworkOnly', // Firestore requires network
          },
        ],
      },
    }),
    mdiWoff2Only(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  base: '/', // Required for Firebase Hosting
  server: {
    port: 3000,
    strictPort: true,
  },
});
