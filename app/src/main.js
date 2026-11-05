// TODO Sentry
import { createApp } from 'vue';

// Brand fonts ship with the app, latin subset only: no request goes to a font service.
import '@fontsource/antonio/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';

import App from './App.vue';
import { i18n } from './i18n.js';
import { router } from './router.js';

createApp(App)
  .use(router)
  .use(i18n)
  .mount('#app');
