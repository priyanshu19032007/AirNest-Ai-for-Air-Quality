import withPWAInit from 'next-pwa';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

const withPWA = withPWAInit({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/(air-quality-api|api|geocoding-api)\.open-meteo\.com\/.*/i,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'open-meteo-cache',
        expiration: {
          maxEntries: 32,
          maxAgeSeconds: 60 * 30,
        },
      },
    },
    {
      urlPattern: /^\/api\/air.*/i,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'airnest-air-api',
        expiration: {
          maxEntries: 16,
          maxAgeSeconds: 60 * 30,
        },
      },
    },
  ],
});

/** @type {(phase: string) => import('next').NextConfig} */
export default function config(phase) {
  return withPWA({
    reactStrictMode: true,
    output: 'standalone',
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    images: {
      unoptimized: true,
    },
  });
}
