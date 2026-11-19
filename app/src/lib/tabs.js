// One tab per wallet: the tab that has the wallet open holds its lock. A tab that loses the lock reloads, so
// the wallet does not stay in its memory.

/**
 * @param {string} id
 * @returns {string}
 */
function lockName(id) {
  return `mon3ro:wallet:${id}`;
}

/**
 * @param {string} id
 * @returns {Promise<void>} when this tab holds the lock
 */
export function take(id) {
  return new Promise((resolve) => {
    navigator.locks.request(lockName(id), { steal: true }, () => {
      resolve();
      // The lock stays while this promise is pending: until the tab unloads or loses the lock.
      return new Promise(() => {});
    }).catch(() => location.reload());
  });
}

/**
 * The tab that has the wallet open reloads, also this tab. The lock does not stay with this tab.
 * @param {string} id
 * @returns {Promise<void>}
 */
export function close(id) {
  return navigator.locks.request(lockName(id), { steal: true }, () => {});
}

/**
 * Ask it only in a tab without an open wallet: such a tab holds no lock.
 * @param {string} id
 * @returns {Promise<boolean>}
 */
export async function isOpenElsewhere(id) {
  const { held } = await navigator.locks.query();
  return held.some((lock) => lock.name === lockName(id));
}
