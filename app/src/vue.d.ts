// tsc checks only JS files. It does not read SFCs, so a .vue import needs a declaration.
declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent;
  export default component;
}
