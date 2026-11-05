import vue from 'eslint-plugin-vue';
import vueScopedCss from 'eslint-plugin-vue-scoped-css';
import config, { browser } from 'eslint-config-coinspace';


/** @type {import('eslint').Linter.Config[]} */
export default [
  { ignores: ['app/dist/', 'site/dist/'] },
  ...vue.configs['flat/recommended'],
  ...vueScopedCss.configs.recommended,
  ...config,
  ...browser,
];
