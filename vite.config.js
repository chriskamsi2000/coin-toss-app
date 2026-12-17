import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
    base: '/coin-toss-app/',
    plugins: [
        VitePWA({
            registerType: 'autoUpdate',
            injectRegister: 'auto',
            manifest: false,
            includeAssets: ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon.svg'],
            workbox: {
                globPatterns: ['**/*.{html,js,css,svg,png,webmanifest}'],
                navigateFallback: '/index.html'
            }
        })
    ]
});
