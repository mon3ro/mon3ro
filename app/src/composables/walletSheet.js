import { useI18n } from 'vue-i18n';
import {
  computed,
  onMounted,
  reactive,
} from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import { errorKey } from '../lib/errors.js';
import { onVisible } from './helpers.js';
import {
  isOpenElsewhere,
  loadWallets,
  open,
  wallets,
} from '../lib/session.js';

/**
 * The wallet sheet of a screen and the unlock of a saved wallet, from the sheet or from a tap on the list.
 * @returns {{
 *   id: string,
 *   name: string,
 *   open: boolean,
 *   error: string,
 *   elsewhere: boolean,
 *   busy: boolean,
 *   show: (id: string, error: string) => void,
 *   unlock: () => Promise<void>,
 *   select: (id: string) => void,
 * }}
 */
export function walletSheet() {
  const { t } = useI18n();
  const router = useRouter();

  const state = reactive({
    id: '',
    name: computed(() => wallets.value.find((item) => item.id === state.id)?.name ?? ''),
    open: false,
    error: '',
    elsewhere: computed(() => isOpenElsewhere(state.id)),
    busy: false,
    show,
    unlock,
    select,
  });

  // Another tab adds, forgets, opens or closes a wallet while this tab shows another screen or is in the background.
  onMounted(loadWallets);
  onVisible(loadWallets);

  onBeforeRouteLeave(() => !state.busy);

  /**
   * @param {string} id
   * @param {string} error - of the last unlock, or empty
   */
  function show(id, error) {
    state.id = id;
    state.error = error;
    state.open = true;
  }

  /** @returns {Promise<void>} */
  async function unlock() {
    state.open = false;
    state.busy = true;
    try {
      await open(state.id);
    } catch (err) {
      console.error(err);
      show(state.id, t(errorKey(err)));
      return;
    } finally {
      state.busy = false;
    }
    router.push('/');
  }

  // An unlock here closes the wallet in the other tab, so the sheet asks first.
  /** @param {string} id */
  function select(id) {
    if (isOpenElsewhere(id)) {
      show(id, '');
    } else {
      state.id = id;
      unlock();
    }
  }

  return state;
}
