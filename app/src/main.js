import { Sentry } from './sentry.js';

import { createApp } from 'vue';

// Brand fonts ship with the app: no request goes to a font service.
import '@fontsource/oswald/700.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/700.css';
import './styles/tokens.css';
import './styles/base.css';

import App from './App.vue';
import { i18n } from './i18n.js';
import { router } from './router.js';

const app = createApp(App);

if (Sentry.isEnabled()) {
  Sentry.addIntegration(Sentry.vueIntegration({
    app,
    attachProps: false,
  }));
}

app
  .use(router)
  .use(i18n)
  .mount('#app');
