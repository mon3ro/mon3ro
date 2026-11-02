import { helpers, tx } from 'monerolib';

import { txKeyGenerator } from './transaction.js';

// postMessage does not copy a function, so the worker makes the key generator.
self.onmessage = (event) => {
  const {
    secretSpendKey,
    secretViewKey,
    keyImages,
    ...params
  } = event.data;
  self.postMessage(tx.createTransaction({
    ...params,
    secretSpendKey: helpers.decodeInt(secretSpendKey),
    secretViewKey: helpers.decodeInt(secretViewKey),
    generateTxSecretKey: txKeyGenerator(secretSpendKey, keyImages),
  }).bytes);
};
