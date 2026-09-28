import { createRouter, createWebHistory } from 'vue-router';

import HomeView from './views/HomeView.vue';

// meta.title is an i18n key for the bar, meta.back is the parent screen for the back button.
const routes = [{
  path: '/', component: HomeView, meta: { title: 'home.title' },
}];

// The design page is a development tool, so it is not in the production build.
if (import.meta.env.DEV) {
  routes.push({
    path: '/design', component: () => import('./views/DesignView.vue'), meta: { title: 'design.title', back: '/' },
  });
}

export const router = createRouter({
  history: createWebHistory(),
  routes,
});
