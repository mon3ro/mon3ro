import {
  computed,
  onMounted,
  onUnmounted,
  reactive,
  ref,
} from 'vue';

/**
 * @returns {{
 *   shown: boolean,
 *   show: () => void,
 *   hide: () => void,
 * }}
 */
export function doneCheck() {
  let timer;
  const check = reactive({
    shown: false,
    show,
    hide,
  });

  function show() {
    check.shown = true;
    clearTimeout(timer);
    timer = setTimeout(hide, 1500);
  }

  function hide() {
    clearTimeout(timer);
    check.shown = false;
  }

  return check;
}

/** @param {() => unknown} callback */
export function onVisible(callback) {
  function onVisibilityChange() {
    if (document.visibilityState === 'visible') {
      callback();
    }
  }
  onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange));
  onUnmounted(() => document.removeEventListener('visibilitychange', onVisibilityChange));
}

/**
 * The field of an optional parameter. It shows the default until the user types in it, and an empty
 * field takes the default: this is not an error. The field gives the text in its normal form.
 * @param {() => string} defaultText
 * @param {(text: string) => boolean} isValid
 * @returns {{
 *   text: string,
 *   error: boolean,
 *   chosen: string,
 *   reset: () => void,
 * }}
 */
export function optionalField(defaultText, isValid) {
  const typed = ref(/** @type {string | null} */ (null));
  return reactive({
    text: computed({
      get: () => typed.value ?? defaultText(),
      set: (value) => { typed.value = value; },
    }),
    error: computed(() => Boolean(typed.value) && !isValid(typed.value)),
    chosen: computed(() => typed.value || defaultText()),
    reset: () => { typed.value = null; },
  });
}
