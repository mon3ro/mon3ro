import process from 'node:process';
import { sentryVitePlugin } from '@sentry/bundler-plugins/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';

import pkg from './package.json' with { type: 'json' };

const NETWORKS = ['regtest', 'mainnet'];

// There are no default values: a build with a wrong network or backend must fail, not start.
function checkEnv(env) {
  if (!NETWORKS.includes(env.VITE_NETWORK)) {
    throw new Error(`.env: VITE_NETWORK must be one of: ${NETWORKS.join(', ')}. See README.md.`);
  }
  if (!URL.canParse(env.VITE_LWS_URL)) {
    throw new Error('.env: VITE_LWS_URL must be a URL. See README.md.');
  }
  if (!URL.canParse(env.VITE_NODE_URL)) {
    throw new Error('.env: VITE_NODE_URL must be a URL. See README.md.');
  }
  if (env.VITE_PRICE_URL && !URL.canParse(env.VITE_PRICE_URL)) {
    throw new Error('.env: VITE_PRICE_URL must be a URL. See README.md.');
  }
}

// The commit comes from Vercel; a local build has none.
function appVersion() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? '0000000';
  return `v${pkg.version}+${sha.slice(0, 7)}`;
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  checkEnv(loadEnv(mode, import.meta.dirname, 'VITE_'));
  return {
    root: 'app',
    envDir: '..',
    plugins: [
      vue(),
      sentryVitePlugin({
        authToken: process.env.SENTRY_AUTH_TOKEN,
        org: 'coinspace-llc',
        project: 'mon3ro',
        release: { name: appVersion() },
        sourcemaps: { delete: true },
        telemetry: false,
        disable: !process.env.SENTRY_AUTH_TOKEN,
      }),
    ],
    define: { 'import.meta.env.APP_VERSION': JSON.stringify(appVersion()) },
  };
});
