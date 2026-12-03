import assert from 'node:assert/strict';
import test from 'node:test';

import { hex } from '@scure/base';

import {
  generateMnemonic,
  isDerivationPath,
  normalizeMnemonic,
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
// The legacy vector is from app/src/lib/mnemonic/legacy.test.js.
const LEGACY = 'velvet lymph giddy number token physics poetry unquoted nibs useful sabotage limits benches ' +
  'lifestyle eden nitrogen anvil fewest avoid batch vials washing fences goat unquoted';
const LEGACY_KEY = '148d78d2aba7dbca5cd8f6abcfb0b3c009ffbdbea1ff373d50ed94d78286640e';
const LEGACY_WORDS = LEGACY.split(' ');
// Valid BIP39, and each word is also in the legacy wordlist.
const BIP39_AND_LEGACY = `${'absorb '.repeat(23)}token`;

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

/** @type {import('../app/src/lib/keys.js').ParsedMnemonic} */
const LEGACY_PARSED = {
  secret: {
    type: 'legacy',
    mnemonic: LEGACY,
  },
  birthday: null,
};

test('parseMnemonic reads a polyseed with full words or with 4-letter prefixes', () => {
  assert.deepEqual(parseMnemonic(POLYSEED), POLYSEED_PARSED);
  assert.deepEqual(parseMnemonic(POLYSEED_PREFIXES), POLYSEED_PARSED);
});

test('parseMnemonic reads BIP39 with the path of Coin Wallet', () => {
  assert.deepEqual(parseMnemonic(BIP39), BIP39_PARSED);
});

test('normalizeMnemonic gives lowercase words with one space between them', () => {
  assert.equal(normalizeMnemonic(` ${BIP39.toUpperCase()}\n`), BIP39);
  assert.equal(normalizeMnemonic(BIP39.replaceAll(' ', ' \n ')), BIP39);
  assert.equal(normalizeMnemonic(BIP39.replace('abandon', 'ａｂａｎｄｏｎ')), BIP39);
});

test('parseMnemonic rejects a polyseed with a wrong word or of another coin', () => {
  assert.deepEqual(parseMnemonic(POLYSEED.replace('grief', 'grid')), { error: 'phrase' });
  assert.deepEqual(parseMnemonic(POLYSEED_AEON), { error: 'phrase' });
});

test('parseMnemonic rejects an encrypted polyseed', () => {
  assert.deepEqual(parseMnemonic(POLYSEED_ENCRYPTED), { error: 'encrypted' });
});

test('parseMnemonic reads a legacy phrase with full words, 3-letter prefixes, or without the checksum word', () => {
  assert.deepEqual(parseMnemonic(LEGACY), LEGACY_PARSED);
  assert.deepEqual(parseMnemonic(LEGACY_WORDS.map((word) => word.slice(0, 3)).join(' ')), LEGACY_PARSED);
  assert.deepEqual(parseMnemonic(LEGACY_WORDS.slice(0, 24).join(' ')), LEGACY_PARSED);
});

test('parseMnemonic rejects a legacy phrase with a wrong word', () => {
  assert.deepEqual(parseMnemonic(LEGACY.replace('giddy', 'gecko')), { error: 'phrase' });
  // Without the checksum word, the legacy phrase takes only full words.
  const prefixes = LEGACY_WORDS.slice(0, 24).map((word) => word.slice(0, 3)).join(' ');
  assert.deepEqual(parseMnemonic(prefixes), { error: 'phrase' });
});

test('parseMnemonic reads 24 words that are valid in both wordlists as BIP39', () => {
  assert.deepEqual(parseMnemonic(BIP39_AND_LEGACY), {
    secret: {
      ...BIP39_PARSED.secret,
      mnemonic: BIP39_AND_LEGACY,
    },
    birthday: null,
  });
});

test('parseMnemonic rejects a wrong number of words', () => {
  assert.deepEqual(parseMnemonic(`${BIP39} abandon`), { error: 'wordCount' });
  assert.deepEqual(parseMnemonic(`${LEGACY} velvet`), { error: 'wordCount' });
  assert.deepEqual(parseMnemonic(''), { error: 'wordCount' });
});

test('generateMnemonic gives the polyseed of the time and the random bytes', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1638446400 * 1000 });
  t.mock.method(globalThis.crypto, 'getRandomValues', (array) => {
    array.set(hex.decode('dd76e7359a0ded37cd0ff0f3c829a5ae0167f3'));
    return array;
  });
  assert.deepEqual(generateMnemonic(), POLYSEED_PARSED);
});

test('isDerivationPath takes BIP32 paths up to 255 levels with indexes below 2^31', () => {
  const valid = [
    'm',
    "m/44'/128'/0'",
    "m/44'/128'/0'/0/1",
    "m/2147483647'",
    `m${"/0'".repeat(255)}`,
  ];
  const invalid = [
    '',
    " m/44'/128'/0' ",
    "44'/128'",
    "M/44'",
    "m/44''",
    "m/44'/",
    'm/x',
    'm/2147483648',
    "m/044'",
    `m${"/0'".repeat(256)}`,
    'm/44’/128’/0’',
  ];
  for (const path of valid) {
    assert.ok(isDerivationPath(path), path);
  }
  for (const path of invalid) {
    assert.ok(!isDerivationPath(path), path);
  }
});

test('seedFromSecret gives the polyseed key for Monero, the BIP39 key at the path and the legacy bytes', async () => {
  assert.equal(hex.encode(await seedFromSecret(POLYSEED_PARSED.secret)), POLYSEED_KEY);
  assert.equal(hex.encode(await seedFromSecret(BIP39_PARSED.secret)), BIP39_KEY);
  assert.equal(hex.encode(await seedFromSecret(LEGACY_PARSED.secret)), LEGACY_KEY);
});
