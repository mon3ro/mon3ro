import assert from 'node:assert/strict';
import test from 'node:test';

import { hex } from '@scure/base';

import {
  generateMnemonic,
  parseMnemonic,
  seedFromSecret,
} from '../app/src/lib/keys.js';

// The polyseed vectors are from app/src/lib/mnemonic/polyseed.test.js.
const POLYSEED =
  'raven tail swear infant grief assist regular lamp duck valid someone little harsh puppy airport language';
const POLYSEED_PREFIXES = 'rave tail swea infan grie assi regul lamp duck vali some litt hars pupp airp langua';
const POLYSEED_KEY = '21268a76048a3b25a4a9ac179d86b12fab5800b8d858da9facf4b0a778dc2840';
const POLYSEED_AEON =
  'puppy guilt tooth horse trouble surge produce minor undo soap solve nature wonder act umbrella upon';
const POLYSEED_ENCRYPTED =
  'hold cancel exhibit arch bird twelve easy member globe antenna jar match exotic tooth lady eager';
const BIP39 = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const BIP39_KEY = '509a0e187f9b7292f3c1e98d95485b499650646bc1af285276e32ce9fffc8fb1';

/** @type {import('../app/src/lib/keys.js').ParsedMnemonic} */
const POLYSEED_PARSED = {
  secret: {
    type: 'polyseed',
    mnemonic: POLYSEED,
  },
  birthday: 1638397746,
};

/** @type {import('../app/src/lib/keys.js').ParsedMnemonic} */
const BIP39_PARSED = {
  secret: {
    type: 'bip39',
    mnemonic: BIP39,
    path: "m/44'/128'/0'",
  },
  birthday: null,
};

test('parseMnemonic reads a polyseed with full words or with 4-letter prefixes', () => {
  assert.deepEqual(parseMnemonic(POLYSEED), POLYSEED_PARSED);
  assert.deepEqual(parseMnemonic(POLYSEED_PREFIXES), POLYSEED_PARSED);
});

test('parseMnemonic reads BIP39 with the path of Coin Wallet', () => {
  assert.deepEqual(parseMnemonic(` ${BIP39.toUpperCase()}\n`), BIP39_PARSED);
});

test('parseMnemonic rejects a polyseed with a wrong word or of another coin', () => {
  assert.deepEqual(parseMnemonic(POLYSEED.replace('grief', 'grid')), { error: 'phrase' });
  assert.deepEqual(parseMnemonic(POLYSEED_AEON), { error: 'phrase' });
});

test('parseMnemonic rejects an encrypted polyseed', () => {
  assert.deepEqual(parseMnemonic(POLYSEED_ENCRYPTED), { error: 'encrypted' });
});

test('parseMnemonic rejects BIP39 with a wrong word count', () => {
  assert.deepEqual(parseMnemonic(`${BIP39} abandon`), { error: 'phrase' });
});

test('generateMnemonic gives the polyseed of the time and the random bytes', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1638446400 * 1000 });
  t.mock.method(globalThis.crypto, 'getRandomValues', (array) => {
    array.set(hex.decode('dd76e7359a0ded37cd0ff0f3c829a5ae0167f3'));
    return array;
  });
  assert.deepEqual(generateMnemonic(), POLYSEED_PARSED);
});

test('seedFromSecret gives the polyseed key for Monero and the BIP39 key at the path', async () => {
  assert.equal(hex.encode(await seedFromSecret(POLYSEED_PARSED.secret)), POLYSEED_KEY);
  assert.equal(hex.encode(await seedFromSecret(BIP39_PARSED.secret)), BIP39_KEY);
});
