import { watch } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';

import CreateView from './views/CreateView.vue';
import ReceiveView from './views/ReceiveView.vue';
import RestoreView from './views/RestoreView.vue';
import SendView from './views/SendView.vue';
import SettingsView from './views/SettingsView.vue';
import StartView from './views/StartView.vue';
import WalletView from './views/WalletView.vue';
import { state } from './lib/session.js';

/** @type {import('vue-router').RouteRecordRaw[]} */
const routes = [{
  path: '/',
  component: StartView,
  meta: { title: 'home.title' },
}, {
  path: '/create',
  component: CreateView,
  meta: { title: 'create.title', back: '/' },
}, {
  path: '/restore',
  component: RestoreView,
  meta: { title: 'restore.title', back: '/' },
}, {
  path: '/wallet',
  component: WalletView,
  meta: { title: 'home.title', wallet: true },
}, {
  path: '/receive',
  component: ReceiveView,
  meta: {
    title: 'receive.title',
    back: '/wallet',
    wallet: true,
  },
}, {
  path: '/send',
  component: SendView,
  meta: {
    title: 'send.title',
    back: '/wallet',
    wallet: true,
  },
}, {
  path: '/settings',
  component: SettingsView,
  meta: {
    title: 'settings.title',
    back: '/wallet',
    wallet: true,
  },
}];

if (import.meta.env.DEV) {
  routes.push({
    path: '/design',
    component: () => import('./views/DesignView.vue'),
    meta: { back: '/' },
  });
}

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

// The open wallet lives only in the memory of the tab, so after a reload the saved wallet must be unlocked.
router.beforeEach((to) => {
  if (to.meta.wallet && !state.id) {
    return '/';
  }
  if (['/', '/create', '/restore'].includes(to.path) && state.id) {
    return '/wallet';
  }
  return true;
});

watch(() => state.id, (id) => {
  if (!id) {
    router.replace('/');
  }
});
