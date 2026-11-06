/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-standard-vue'],
  ignoreFiles: ['app/dist/**'],
  rules: {
    'comment-empty-line-before': null,
  },
};
