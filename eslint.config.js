import vue from 'eslint-plugin-vue';
import vueScopedCss from 'eslint-plugin-vue-scoped-css';
import config, { browser } from 'eslint-config-coinspace';


/** @type {import('eslint').Linter.Config[]} */
export default [
  { ignores: ['app/dist/'] },
  ...vue.configs['flat/recommended'],
  ...vueScopedCss.configs.recommended,
  ...config,
  ...browser,
  {
    rules: {
      'vue/multi-word-component-names': ['error', {
        ignores: ['Address', 'Amount', 'Icon', 'Mnemonic', 'Sheet'],
      }],
    },
  },
];
