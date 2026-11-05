import { defineConfig } from 'vite';

// The marketing site: static pages that share the wallet's tokens and fonts. It needs no .env.
// https://vite.dev/config/
export default defineConfig({
  root: 'site',
  server: { port: 5174 },
  preview: { port: 5174 },
});
