// The vectors come from the C reference (https://github.com/tevador/polyseed) with OpenSSL PBKDF2-HMAC-SHA256 and utf8proc NFC/NFKD.
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wallet } from 'monerolib';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

import {
  COIN,
  bytesToPolyseed,
  createPolyseed,
  decryptPolyseed,
  decryptPolyseedSync,
  deriveKey,
  deriveKeySync,
  encryptPolyseed,
  encryptPolyseedSync,
  isEncrypted,
  mnemonicToPolyseed,
  polyseedToBytes,
  polyseedToMnemonic,
} from './polyseed.js';

const FEATURE_FOO = 1;
const FEATURE_BAR = 2;
const FEATURE_QUX = 4;
const ENCRYPTED = 0b10000;

const EPOCH = 1635768000;
const TIME_STEP = 2629746;

/**
 * @typedef {object} Vector
 * @property {string} name
 * @property {string} storage
 * @property {number} coin
 * @property {number} features
 * @property {boolean} encrypted
 * @property {string} phrase
 * @property {number} birthday
 * @property {string} [key]
 * @property {string} [password]
 * @property {Vector} [plain]
 */

const SEED1 = {
  name: 'seed1',
  storage: '504f4c59534545440100dd76e7359a0ded37cd0ff0f3c829a5ae016733ff9375',
  coin: COIN.MONERO,
  features: 0,
  encrypted: false,
  phrase: 'raven tail swear infant grief assist regular lamp duck valid someone little harsh puppy airport language',
  key: '21268a76048a3b25a4a9ac179d86b12fab5800b8d858da9facf4b0a778dc2840',
  birthday: 1638397746,
};

const SEED1_AEON = {
  ...SEED1,
  name: 'seed1 for aeon',
  coin: COIN.AEON,
  phrase: 'raven talent swear infant grief assist regular lamp duck valid someone little harsh puppy airport language',
  key: '5fe243fa4b9dcfe488b910d923e496b7f333082920dbb2fe019e3a7736936929',
};

const SEED2 = {
  name: 'seed2',
  storage: '504f4c595345454433025a2b02df7db21fcbe6ec6df137d54c7b20fd2bff4f72',
  coin: COIN.MONERO,
  features: 0,
  encrypted: false,
  phrase: 'enemy foam project column tent rare left salad roast horse shaft latin fantasy kitchen loop sustain',
  key: '35797a77a65f86ed1b78ddca70842b4cc9f6b11b3efadedb72a0d44a522b9a4f',
  birthday: 3116314998,
};

const SEED3 = {
  name: 'seed3',
  storage: '504f4c5953454544f70367b936dfa4da6ae8d3b3cdb3b937f4027b0e3bff7075',
  coin: COIN.AEON,
  features: 0,
  encrypted: false,
  phrase: 'puppy guilt tooth horse trouble surge produce minor undo soap solve nature wonder act umbrella upon',
  key: '98449201428bb58c862c378bc5bf9db0636450099203627311086fd535a1d480',
  birthday: 4304960190,
};

const SEED3_FOO = {
  name: 'seed3 with feature foo',
  storage: '504f4c5953454544f70767b936dfa4da6ae8d3b3cdb3b937f4027b0e3bff5075',
  coin: COIN.AEON,
  features: FEATURE_FOO,
  encrypted: false,
  phrase: 'present guilt tooth horse trouble surprise produce minor undo soap solve nature wonder act umbrella upon',
  key: 'c592f2b5998f37f22ac7abc3473b3a9aadb2ff57b67fee8d555ab6123e8741ac',
  birthday: 4304960190,
};

const SEED3_FOO_ENCRYPTED = {
  name: 'seed3 with feature foo encrypted by "password"',
  storage: '504f4c5953454544f747efde410187be74c9734ee89e8e9e2469568906ffbc76',
  coin: COIN.AEON,
  features: FEATURE_FOO,
  encrypted: true,
  phrase: 'stuff used jungle avoid gift salmon spring now squirrel trim kick try math harvest focus museum',
  birthday: 4304960190,
  password: 'password',
  plain: SEED3_FOO,
};

const SEED3_ENCRYPTED = {
  name: 'seed3 encrypted by "password"',
  storage: '504f4c5953454544f743efde410187be74c9734ee89e8e9e2469568906ff9c76',
  coin: COIN.AEON,
  features: 0,
  encrypted: true,
  phrase: 'squeeze used jungle avoid gift salad spring now squirrel trim kick try math harvest focus museum',
  birthday: 4304960190,
  password: 'password',
  plain: SEED3,
};

const SEED1_ENCRYPTED_NFKD = {
  name: 'seed1 encrypted by "pässwörd"',
  storage: '504f4c595345454401402113e0b05aeb1178ad8d09ddd88d40e4df2413ff6473',
  coin: COIN.MONERO,
  features: 0,
  encrypted: true,
  phrase: 'hold cancel exhibit arch bird twelve easy member globe antenna jar match exotic tooth lady eager',
  birthday: 1638397746,
  password: 'pässwörd',
  plain: SEED1,
};

const SEED_LONG = {
  name: 'long phrase storage',
  storage: '504f4c59534545440800c6cc79603922f1b9608b22c390e7790e4c7039ff3676',
  coin: COIN.MONERO,
  features: 0,
  encrypted: false,
  phrase: 'short short crack noodle atom carpet short noodle carpet carpet atom atom taxi atom crack atom',
  key: '290a5ad1276c3adef5c501691c84aaf4946dc9191baac4fa65db796097bc4d00',
  birthday: 1656805968,
};

// https://github.com/monero-project/monero/blob/717a423501bc19de0bf200715149b1525fe955dc/tests/functional_tests/wallet.py
const SEED_MONERO_WALLET = {
  phrase: 'pulse tone truth head invite orphan sock wet crumble oven price corn pilot antenna luxury strategy',
  birthday: 1783033776,
  address: '455jFA8HBVzH6nMt2AnNXGR77VR3BypYJXYiYCRkHmTY6XtqebWpu9RhA8gv6q68fC9cuSg2NUX49Wtgtr9Az5ynGgogCzt',
};

/** @type {Vector[]} */
const VECTORS = [
  SEED1,
  SEED1_AEON,
  SEED2,
  SEED3,
  SEED3_FOO,
  SEED3_FOO_ENCRYPTED,
  SEED3_ENCRYPTED,
  SEED1_ENCRYPTED_NFKD,
  SEED_LONG,
];

/** @type {[Vector, number, string][]} */
const CREATE_INPUTS = [
  [SEED1, 1638446400, 'dd76e7359a0ded37cd0ff0f3c829a5ae0167f3'],
  [SEED2, 3118651200, '5a2b02df7db21fcbe6ec6df137d54c7b20fd2b'],
  [SEED3, 4305268800, '67b936dfa4da6ae8d3b3cdb3b937f4027b0e3b'],
  [SEED3_FOO, 4305268800, '67b936dfa4da6ae8d3b3cdb3b937f4027b0e3b'],
];

const SEED_RESERVED = {
  storage: '504f4c59534545440120dd76e7359a0ded37cd0ff0f3c829a5ae016733ff9775',
  phrase: 'real tail sweet infant grief assist regular lamp duck valid someone little harsh puppy airport language',
};

const PHRASE_EN1 = SEED1.phrase;

const DECODE_VALID = [
  ['4-character prefixes', 'rave tail swea infan grie assi regul lamp duck vali some litt hars pupp airp langua'],
  ['one trailing space', PHRASE_EN1 + ' '],
  ['two trailing spaces', PHRASE_EN1 + '  '],
  ['a leading space', ' ' + PHRASE_EN1],
  ['a double space', PHRASE_EN1.replace(' ', '  ')],
  ['a tab separator', PHRASE_EN1.replace(' ', '\t')],
  ['a line break', PHRASE_EN1.replace(' ', '\r\n')],
  ['ideographic spaces', PHRASE_EN1.replaceAll(' ', '　')],
  ['fullwidth characters', PHRASE_EN1.replace('raven', 'ｒａｖｅｎ')],
  ['an uppercase word', PHRASE_EN1.replace('raven', 'RAVEN')],
  ['a capitalized word', PHRASE_EN1.replace('raven', 'Raven')],
];

/** @type {[string, string, string, number?][]} */
const DECODE_INVALID = [
  [
    'an unknown suffix',
    'ravexxx tail swea infan grie assi regul lamp duck vali some litt hars pupp airp langua',
    'UNKNOWN_WORD',
  ],
  ['a word longer than the wordlist word', PHRASE_EN1.replace('infant', 'infantile'), 'UNKNOWN_WORD'],
  ['a prefix shorter than 4 characters', PHRASE_EN1.replace('raven', 'rav'), 'UNKNOWN_WORD'],
  ['2 words', 'xxx xxx', 'NUM_WORDS'],
  ['120 words', 'xxx '.repeat(120), 'NUM_WORDS'],
  ['an empty string', '', 'NUM_WORDS'],
  ['only spaces', '   ', 'NUM_WORDS'],
  ['15 words', PHRASE_EN1.slice(0, PHRASE_EN1.lastIndexOf(' ')), 'NUM_WORDS'],
  ['17 words', PHRASE_EN1 + ' zoo', 'NUM_WORDS'],
  ['a different coin', PHRASE_EN1, 'CHECKSUM', COIN.AEON],
  ['a single word error', PHRASE_EN1.replace('grief', 'grid'), 'CHECKSUM'],
  [
    'a Spanish phrase that matches English prefixes',
    'impo sort usua cabi venu nobl oliv clim cont barr marc auto prod vaca torn fati',
    'CHECKSUM',
  ],
  ['the reserved feature', SEED_RESERVED.phrase, 'UNSUPPORTED_FEATURES'],
  ['a feature that is not allowed', SEED3_FOO.phrase, 'UNSUPPORTED_FEATURES', COIN.AEON],
];

/** @type {[string, number, number][]} */
const ROUNDTRIP_INPUTS = [
  ['no features', 0, COIN.MONERO],
  ['feature foo', FEATURE_FOO, COIN.AEON],
];

const polyseedError = (code) => ({ name: 'PolyseedError', code });

const fromHex = (storage, allowedFeatures) => bytesToPolyseed(hexToBytes(storage), { allowedFeatures });

const toHex = (polyseed) => bytesToHex(polyseedToBytes(polyseed));

const allFeatures = (v) => v.features | (v.encrypted ? ENCRYPTED : 0);

function createWith(t, time, rand, features) {
  t.mock.timers.enable({ apis: ['Date'], now: time * 1000 });
  t.mock.method(globalThis.crypto, 'getRandomValues', (arr) => {
    assert.equal(arr.length, rand.length);
    arr.set(rand);
    return arr;
  });
  return createPolyseed({ features });
}

describe('polyseed', () => {
  describe('createPolyseed', () => {
    for (const [v, time, rand] of CREATE_INPUTS) {
      it(`creates ${v.name}`, (t) => {
        const polyseed = createWith(t, time, hexToBytes(rand), v.features);
        assert.equal(toHex(polyseed), v.storage);
        assert.ok(polyseed.birthday <= time && polyseed.birthday + 2630000 > time);
        assert.equal(polyseed.features, v.features);
        assert.equal(isEncrypted(polyseed), false);
      });
    }

    it('creates polyseeds with user features', () => {
      for (const features of [FEATURE_FOO, FEATURE_BAR, FEATURE_QUX, FEATURE_FOO | FEATURE_QUX]) {
        assert.equal(createPolyseed({ features }).features, features);
      }
    });

    it('rejects invalid features', () => {
      for (const features of [8, -1, 1.5]) {
        assert.throws(() => createPolyseed({ features }), RangeError);
      }
    });
  });

  describe('deriveKey', () => {
    for (const v of VECTORS.filter((v) => !v.encrypted)) {
      it(`derives the key for ${v.name}`, async () => {
        const polyseed = fromHex(v.storage, v.features);
        assert.equal(bytesToHex(deriveKeySync(polyseed, { coin: v.coin })), v.key);
        assert.equal(bytesToHex(await deriveKey(polyseed, { coin: v.coin })), v.key);
      });
    }

    it('uses Monero and 32 bytes by default', () => {
      assert.equal(bytesToHex(deriveKeySync(fromHex(SEED1.storage))), SEED1.key);
    });

    it('rejects an encrypted polyseed', async () => {
      const polyseed = fromHex(SEED3_ENCRYPTED.storage);
      assert.throws(() => deriveKeySync(polyseed), polyseedError('ENCRYPTED'));
      await assert.rejects(deriveKey(polyseed), polyseedError('ENCRYPTED'));
    });
  });

  describe('polyseedToBytes and bytesToPolyseed', () => {
    for (const v of VECTORS) {
      it(`loads ${v.name}`, () => {
        const polyseed = fromHex(v.storage, v.features);
        assert.equal(toHex(polyseed), v.storage);
        assert.equal(polyseed.birthday, v.birthday);
        assert.equal(polyseed.features, allFeatures(v));
        assert.equal(isEncrypted(polyseed), v.encrypted);
      });
    }

    it('rejects bytes with any bit flipped', () => {
      const bytes = hexToBytes(SEED1.storage);
      for (let i = 0; i < bytes.length; i++) {
        for (let j = 0; j < 8; j++) {
          bytes[i] ^= 1 << j;
          assert.throws(() => bytesToPolyseed(bytes), { name: 'PolyseedError' });
          bytes[i] ^= 1 << j;
        }
      }
    });

    it('does not share memory with the input Buffer', () => {
      const buffer = Buffer.from(SEED1.storage, 'hex');
      const polyseed = bytesToPolyseed(buffer);
      buffer.fill(0);
      assert.equal(toHex(polyseed), SEED1.storage);
    });

    it('rejects the reserved feature', () => {
      assert.throws(() => fromHex(SEED_RESERVED.storage, 7), polyseedError('UNSUPPORTED_FEATURES'));
    });

    it('rejects a feature that is not allowed', () => {
      assert.throws(() => fromHex(SEED3_FOO.storage), polyseedError('UNSUPPORTED_FEATURES'));
    });
  });

  describe('polyseedToMnemonic and mnemonicToPolyseed', () => {
    for (const v of VECTORS) {
      it(`encodes ${v.name}`, () => {
        assert.equal(polyseedToMnemonic(fromHex(v.storage, v.features), wordlist, { coin: v.coin }), v.phrase);
      });

      it(`decodes ${v.name}`, () => {
        const polyseed = mnemonicToPolyseed(v.phrase, wordlist, { coin: v.coin, allowedFeatures: v.features });
        assert.equal(toHex(polyseed), v.storage);
      });
    }

    for (const [name, phrase] of DECODE_VALID) {
      it(`decodes a phrase with ${name}`, () => {
        assert.equal(toHex(mnemonicToPolyseed(phrase, wordlist)), SEED1.storage);
      });
    }

    for (const [name, phrase, code, coin] of DECODE_INVALID) {
      it(`rejects a phrase with ${name}`, () => {
        assert.throws(() => mnemonicToPolyseed(phrase, wordlist, { coin }), polyseedError(code));
      });
    }
  });

  describe('roundtrip', () => {
    for (const [name, features, coin] of ROUNDTRIP_INPUTS) {
      it(`round-trips a new polyseed with ${name}`, () => {
        const polyseed = createPolyseed({ features });
        const decoded = mnemonicToPolyseed(polyseedToMnemonic(polyseed, wordlist, { coin }), wordlist, {
          coin,
          allowedFeatures: features,
        });
        assert.deepEqual(polyseedToBytes(decoded), polyseedToBytes(polyseed));
      });
    }
  });

  describe('encryptPolyseed and decryptPolyseed', () => {
    for (const v of VECTORS.filter((v) => v.encrypted)) {
      it(`encrypts ${v.plain.name} with "${v.password}"`, async () => {
        const polyseed = fromHex(v.plain.storage, v.features);
        assert.equal(toHex(encryptPolyseedSync(polyseed, v.password)), v.storage);
        assert.equal(toHex(await encryptPolyseed(polyseed, v.password)), v.storage);
        assert.equal(toHex(polyseed), v.plain.storage);
        assert.equal(isEncrypted(polyseed), false);
      });

      it(`decrypts ${v.name}`, async () => {
        const polyseed = fromHex(v.storage, v.features);
        assert.equal(toHex(decryptPolyseedSync(polyseed, v.password)), v.plain.storage);
        assert.equal(toHex(await decryptPolyseed(polyseed, v.password)), v.plain.storage);
        assert.equal(isEncrypted(polyseed), true);
      });
    }

    it('normalizes the password to NFKD', () => {
      const encrypted = encryptPolyseedSync(fromHex(SEED1.storage), 'pässwörd');
      assert.equal(toHex(encrypted), SEED1_ENCRYPTED_NFKD.storage);
    });

    it('rejects encrypting an encrypted polyseed', async () => {
      const polyseed = fromHex(SEED3_ENCRYPTED.storage);
      assert.throws(() => encryptPolyseedSync(polyseed, 'password'), polyseedError('ENCRYPTED'));
      await assert.rejects(encryptPolyseed(polyseed, 'password'), polyseedError('ENCRYPTED'));
    });

    it('rejects decrypting a polyseed that is not encrypted', async () => {
      const polyseed = fromHex(SEED3.storage);
      assert.throws(() => decryptPolyseedSync(polyseed, 'password'), polyseedError('NOT_ENCRYPTED'));
      await assert.rejects(decryptPolyseed(polyseed, 'password'), polyseedError('NOT_ENCRYPTED'));
    });
  });

  describe('keys and addresses', () => {
    it('derives the address of the Monero wallet test seed', () => {
      const polyseed = mnemonicToPolyseed(SEED_MONERO_WALLET.phrase, wordlist);
      assert.equal(polyseed.birthday, SEED_MONERO_WALLET.birthday);
      assert.equal(wallet.getAddress(wallet.keysFromSeed(deriveKeySync(polyseed))), SEED_MONERO_WALLET.address);
    });
  });

  describe('polyseed object', () => {
    const valid = fromHex(SEED1.storage);
    /** @type {[string, object][]} */
    const invalid = [
      ['an 18-byte secret', { secret: valid.secret.subarray(0, 18) }],
      ['high bits in the last secret byte', { secret: valid.secret.map((byte, i) => (i === 18 ? byte | 0x40 : byte)) }],
      ['the reserved feature bit', { features: 0b01000 }],
      ['features above 5 bits', { features: 32 }],
      ['features above 32 bits', { features: 2 ** 32 }],
      ['a birthday off the step grid', { birthday: valid.birthday + 1 }],
      ['a birthday before the epoch', { birthday: EPOCH - TIME_STEP }],
      ['a birthday after the last step', { birthday: EPOCH + 1024 * TIME_STEP }],
    ];

    for (const [name, change] of invalid) {
      it(`rejects a polyseed with ${name}`, async () => {
        const polyseed = { ...valid, ...change };
        assert.throws(() => polyseedToMnemonic(polyseed, wordlist), RangeError);
        assert.throws(() => polyseedToBytes(polyseed), RangeError);
        assert.throws(() => isEncrypted(polyseed), RangeError);
        assert.throws(() => deriveKeySync(polyseed), RangeError);
        assert.throws(() => encryptPolyseedSync(polyseed, 'password'), RangeError);
        assert.throws(() => decryptPolyseedSync(polyseed, 'password'), RangeError);
        await assert.rejects(deriveKey(polyseed), RangeError);
        await assert.rejects(encryptPolyseed(polyseed, 'password'), RangeError);
        await assert.rejects(decryptPolyseed(polyseed, 'password'), RangeError);
      });
    }

    it('rejects a polyseed with a string birthday', () => {
      assert.throws(() => polyseedToBytes(/** @type {any} */ ({ ...valid, birthday: String(EPOCH) })), TypeError);
    });

    it('keeps a polyseed after structuredClone', () => {
      const polyseed = fromHex(SEED3_FOO_ENCRYPTED.storage, FEATURE_FOO);
      assert.equal(toHex(structuredClone(polyseed)), SEED3_FOO_ENCRYPTED.storage);
    });
  });

  describe('arguments', () => {
    it('rejects an invalid coin', async () => {
      const polyseed = fromHex(SEED1.storage);
      for (const coin of [2048, -1, 1.5]) {
        assert.throws(() => polyseedToMnemonic(polyseed, wordlist, { coin }), RangeError);
        assert.throws(() => mnemonicToPolyseed(PHRASE_EN1, wordlist, { coin }), RangeError);
        assert.throws(() => deriveKeySync(polyseed, { coin }), RangeError);
        await assert.rejects(deriveKey(polyseed, { coin }), RangeError);
      }
    });

    it('rejects an invalid wordlist', () => {
      const polyseed = fromHex(SEED1.storage);
      for (const list of [[], wordlist.slice(1)]) {
        assert.throws(() => polyseedToMnemonic(polyseed, list), TypeError);
        assert.throws(() => mnemonicToPolyseed(PHRASE_EN1, list), TypeError);
      }
    });

    it('rejects invalid allowed features', () => {
      assert.throws(() => mnemonicToPolyseed(PHRASE_EN1, wordlist, { allowedFeatures: 8 }), RangeError);
      assert.throws(() => fromHex(SEED1.storage, 8), RangeError);
    });

    it('rejects an invalid byte length', () => {
      assert.throws(() => bytesToPolyseed(new Uint8Array(31)), RangeError);
    });
  });
});
