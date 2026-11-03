import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';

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

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  checkEnv(loadEnv(mode, import.meta.dirname, 'VITE_'));
  return {
    root: 'app',
    envDir: '..',
    plugins: [vue()],
  };
});
