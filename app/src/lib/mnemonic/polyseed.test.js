// The vectors come from the C reference (https://github.com/tevador/polyseed) with OpenSSL PBKDF2-HMAC-SHA256 and utf8proc NFC/NFKD.
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wordlist } from '@scure/bip39/wordlists/english.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

import { COIN, Polyseed } from './polyseed.js';

const FEATURE_FOO = 1;
const FEATURE_BAR = 2;
const FEATURE_QUX = 4;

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

const fromHex = (storage, allowedFeatures) => Polyseed.fromBytes(hexToBytes(storage), { allowedFeatures });

const toHex = (seed) => bytesToHex(seed.toBytes());

function createWith(t, time, rand, features) {
  t.mock.timers.enable({ apis: ['Date'], now: time * 1000 });
  t.mock.method(globalThis.crypto, 'getRandomValues', (arr) => {
    assert.equal(arr.length, rand.length);
    arr.set(rand);
    return arr;
  });
  return Polyseed.create({ features });
}

describe('Polyseed', () => {
  describe('create', () => {
    for (const [v, time, rand] of CREATE_INPUTS) {
      it(`creates ${v.name}`, (t) => {
        const seed = createWith(t, time, hexToBytes(rand), v.features);
        assert.equal(toHex(seed), v.storage);
        assert.ok(seed.birthday <= time && seed.birthday + 2630000 > time);
        assert.equal(seed.features, v.features);
        assert.equal(seed.encrypted, false);
      });
    }

    it('creates seeds with user features', () => {
      for (const features of [FEATURE_FOO, FEATURE_BAR, FEATURE_QUX, FEATURE_FOO | FEATURE_QUX]) {
        assert.equal(Polyseed.create({ features }).features, features);
      }
    });

    it('rejects invalid features', () => {
      for (const features of [8, -1, 1.5]) {
        assert.throws(() => Polyseed.create({ features }), RangeError);
      }
    });
  });

  describe('deriveKey', () => {
    for (const v of VECTORS.filter((v) => !v.encrypted)) {
      it(`derives the key for ${v.name}`, async () => {
        const seed = fromHex(v.storage, v.features);
        assert.equal(bytesToHex(seed.deriveKeySync({ coin: v.coin })), v.key);
        assert.equal(bytesToHex(await seed.deriveKey({ coin: v.coin })), v.key);
      });
    }

    it('uses Monero and 32 bytes by default', () => {
      assert.equal(bytesToHex(fromHex(SEED1.storage).deriveKeySync()), SEED1.key);
    });

    it('rejects an encrypted seed', async () => {
      const seed = fromHex(SEED3_ENCRYPTED.storage);
      assert.throws(() => seed.deriveKeySync(), polyseedError('ENCRYPTED'));
      await assert.rejects(seed.deriveKey(), polyseedError('ENCRYPTED'));
    });
  });

  describe('toBytes and fromBytes', () => {
    for (const v of VECTORS) {
      it(`loads ${v.name}`, () => {
        const seed = fromHex(v.storage, v.features);
        assert.equal(toHex(seed), v.storage);
        assert.equal(seed.birthday, v.birthday);
        assert.equal(seed.features, v.features);
        assert.equal(seed.encrypted, v.encrypted);
      });
    }

    it('rejects bytes with any bit flipped', () => {
      const bytes = hexToBytes(SEED1.storage);
      for (let i = 0; i < bytes.length; i++) {
        for (let j = 0; j < 8; j++) {
          bytes[i] ^= 1 << j;
          assert.throws(() => Polyseed.fromBytes(bytes), { name: 'PolyseedError' });
          bytes[i] ^= 1 << j;
        }
      }
    });

    it('does not share memory with the input Buffer', () => {
      const buffer = Buffer.from(SEED1.storage, 'hex');
      const seed = Polyseed.fromBytes(buffer);
      buffer.fill(0);
      assert.equal(toHex(seed), SEED1.storage);
    });

    it('rejects the reserved feature', () => {
      assert.throws(() => fromHex(SEED_RESERVED.storage, 7), polyseedError('UNSUPPORTED_FEATURES'));
    });

    it('rejects a feature that is not allowed', () => {
      assert.throws(() => fromHex(SEED3_FOO.storage), polyseedError('UNSUPPORTED_FEATURES'));
    });
  });

  describe('toMnemonic and fromMnemonic', () => {
    for (const v of VECTORS) {
      it(`encodes ${v.name}`, () => {
        assert.equal(fromHex(v.storage, v.features).toMnemonic(wordlist, { coin: v.coin }), v.phrase);
      });

      it(`decodes ${v.name}`, () => {
        const seed = Polyseed.fromMnemonic(v.phrase, wordlist, { coin: v.coin, allowedFeatures: v.features });
        assert.equal(toHex(seed), v.storage);
      });
    }

    for (const [name, phrase] of DECODE_VALID) {
      it(`decodes a phrase with ${name}`, () => {
        assert.equal(toHex(Polyseed.fromMnemonic(phrase, wordlist)), SEED1.storage);
      });
    }

    for (const [name, phrase, code, coin] of DECODE_INVALID) {
      it(`rejects a phrase with ${name}`, () => {
        assert.throws(() => Polyseed.fromMnemonic(phrase, wordlist, { coin }), polyseedError(code));
      });
    }
  });

  describe('roundtrip', () => {
    for (const [name, features, coin] of ROUNDTRIP_INPUTS) {
      it(`round-trips a new seed with ${name}`, () => {
        const seed = Polyseed.create({ features });
        const decoded = Polyseed.fromMnemonic(seed.toMnemonic(wordlist, { coin }), wordlist, {
          coin,
          allowedFeatures: features,
        });
        assert.deepEqual(decoded.toBytes(), seed.toBytes());
      });
    }
  });

  describe('encrypt and decrypt', () => {
    for (const v of VECTORS.filter((v) => v.encrypted)) {
      it(`encrypts ${v.plain.name} with "${v.password}"`, async () => {
        const seed = fromHex(v.plain.storage, v.features);
        assert.equal(toHex(seed.encryptSync(v.password)), v.storage);
        assert.equal(toHex(await seed.encrypt(v.password)), v.storage);
        assert.equal(toHex(seed), v.plain.storage);
        assert.equal(seed.encrypted, false);
      });

      it(`decrypts ${v.name}`, async () => {
        const seed = fromHex(v.storage, v.features);
        assert.equal(toHex(seed.decryptSync(v.password)), v.plain.storage);
        assert.equal(toHex(await seed.decrypt(v.password)), v.plain.storage);
        assert.equal(seed.encrypted, true);
      });
    }

    it('normalizes the password to NFKD', () => {
      const encrypted = fromHex(SEED1.storage).encryptSync('pässwörd');
      assert.equal(toHex(encrypted), SEED1_ENCRYPTED_NFKD.storage);
    });

    it('rejects encrypting an encrypted seed', async () => {
      const seed = fromHex(SEED3_ENCRYPTED.storage);
      assert.throws(() => seed.encryptSync('password'), polyseedError('ENCRYPTED'));
      await assert.rejects(seed.encrypt('password'), polyseedError('ENCRYPTED'));
    });

    it('rejects decrypting a seed that is not encrypted', async () => {
      const seed = fromHex(SEED3.storage);
      assert.throws(() => seed.decryptSync('password'), polyseedError('NOT_ENCRYPTED'));
      await assert.rejects(seed.decrypt('password'), polyseedError('NOT_ENCRYPTED'));
    });
  });

  describe('arguments', () => {
    it('rejects an invalid coin', async () => {
      const seed = fromHex(SEED1.storage);
      for (const coin of [2048, -1, 1.5]) {
        assert.throws(() => seed.toMnemonic(wordlist, { coin }), RangeError);
        assert.throws(() => Polyseed.fromMnemonic(PHRASE_EN1, wordlist, { coin }), RangeError);
        assert.throws(() => seed.deriveKeySync({ coin }), RangeError);
        await assert.rejects(seed.deriveKey({ coin }), RangeError);
      }
    });

    it('rejects an invalid wordlist', () => {
      const seed = fromHex(SEED1.storage);
      for (const list of [[], wordlist.slice(1)]) {
        assert.throws(() => seed.toMnemonic(list), TypeError);
        assert.throws(() => Polyseed.fromMnemonic(PHRASE_EN1, list), TypeError);
      }
    });

    it('rejects invalid allowed features', () => {
      assert.throws(() => Polyseed.fromMnemonic(PHRASE_EN1, wordlist, { allowedFeatures: 8 }), RangeError);
      assert.throws(() => fromHex(SEED1.storage, 8), RangeError);
    });

    it('rejects an invalid byte length', () => {
      assert.throws(() => Polyseed.fromBytes(new Uint8Array(31)), RangeError);
    });
  });
});
