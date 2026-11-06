// TODO Sentry
import { createApp } from 'vue';

// Brand fonts ship with the app: no request goes to a font service. Each subset has its own
// unicode-range, so a browser downloads only the scripts on the page, Latin or Cyrillic.
import '@fontsource/oswald/700.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/700.css';
import './styles/tokens.css';
import './styles/base.css';

import App from './App.vue';
import { i18n } from './i18n.js';
import { router } from './router.js';

createApp(App)
  .use(router)
  .use(i18n)
  .mount('#app');
