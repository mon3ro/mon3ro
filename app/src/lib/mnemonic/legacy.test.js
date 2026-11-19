import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wallet } from 'monerolib';
import {
  bytesToHex,
  hexToBytes,
  randomBytes,
} from '@noble/hashes/utils.js';

import { wordlist } from './legacy-english.js';
import { bytesToMnemonic, mnemonicToBytes } from './legacy.js';

/**
 * @typedef {object} Vector
 * @property {string} name
 * @property {string} phrase
 * @property {string} [seed]
 * @property {string} [secretViewKey]
 * @property {string} [publicSpendKey]
 * @property {string} [publicViewKey]
 * @property {string} [address]
 */

const repeat = (word, count) => Array(count).fill(word).join(' ');

// https://github.com/monero-project/monero/blob/v0.18.5.1/tests/functional_tests/wallet.py
const VELVET = {
  name: 'velvet',
  phrase: 'velvet lymph giddy number token physics poetry unquoted nibs useful sabotage limits benches ' +
    'lifestyle eden nitrogen anvil fewest avoid batch vials washing fences goat unquoted',
  seed: '148d78d2aba7dbca5cd8f6abcfb0b3c009ffbdbea1ff373d50ed94d78286640e',
  secretViewKey: '49774391fa5e8d249fc2c5b45dadef13534bf2483dede880dac88f061e809100',
  publicSpendKey: '1b3bd040020d3712ab84992b773d0a965134eb2df0392fb84af95de8a17be2ab',
  publicViewKey: '231c9bf8341c6a870d92e3fb98063a90a355fb8dbf74a8561b9d7f9273247e99',
  address: '42ey1afDFnn4886T7196doS9GPMzexD9gXpsZJDwVjeRVdFCSoHnv7KPbBeGpzJBzHRCAs9UxqeoyFQMYbqSWYTfJJQAWDm',
};

// https://github.com/monero-project/monero/blob/v0.18.5.1/tests/functional_tests/transfer.py
const PEELED = {
  name: 'peeled',
  phrase: 'peeled mixture ionic radar utopia puddle buying illness nuns gadget river spout cavernous bounced ' +
    'paradise drunk looking cottage jump tequila melting went winter adjust spout',
  address: '44Kbx4sJ7JDRDV5aAhLJzQCjDz2ViLRduE3ijDZu3osWKBjMGkV1XPk4pfDUMqt1Aiezvephdqm6YD19GKFD9ZcXVUTp6BW',
};

const DILUTE = {
  name: 'dilute',
  phrase: 'dilute gutter certain antics pamphlet macro enjoy left slid guarded bogeys upload nineteen bomb ' +
    'jubilee enhanced irritate turnip eggs swung jukebox loudly reduce sedan slid',
  address: '46r4nYSevkfBUMhuykdK3gQ98XDqDTYW1hNLaXNvjpsJaSbNtdXh1sKMsdVgqkaihChAzEy29zEDPMR3NHQvGoZCLGwTerK',
};

// https://github.com/kayabaNerve/monero-wallet-util/blob/c75eaf798ca83d7c6c83b7e352a2fec4cc0de56a/seed/src/tests.rs
const WASHING = {
  name: 'washing',
  phrase: 'washing thirsty occur lectures tuesday fainted toxic adapt abnormal memoir nylon mostly building ' +
    'shrugged online ember northern ruby woes dauntless boil family illness inroads northern',
  seed: 'c0af65c0dd837e666b9d0dfed62745f4df35aed7ea619b2798a709f0fe545403',
  secretViewKey: '513ba91c538a5a9069e0094de90e927c0cd147fa10428ce3ac1afd49f63e3b01',
};

const PLUS = {
  name: 'plus',
  phrase: repeat('plus', 25),
  seed: '3b040000'.repeat(8),
  secretViewKey: '43a8a7715eed11eff145a2024ddcc39740255156da7bbd736ee66a0838053a02',
};

const AUDIO = {
  name: 'audio',
  phrase: repeat('audio', 25),
  seed: '79000000'.repeat(8),
  secretViewKey: '20bec797ab96780ae6a045dd816676ca7ed1d7c6773f7022d03ad234b581d600',
};

/** @type {Vector[]} */
const VECTORS = [VELVET, PEELED, DILUTE, WASHING, PLUS, AUDIO];

// https://github.com/monero-project/monero/blob/v0.18.5.1/tests/unit_tests/mnemonics.cpp
const PARTIAL_PHRASE = 'crim bam scamp gna limi woma wron tuit birth mundane donuts square cohesive dolphin titans ' +
  'narrate fue saved wrap aloof magic mirr toget upda wra';

// https://github.com/monero-project/monero/blob/8e3b4b774f07ade4dfbecf0c399d8964104e188a/tests/unit_tests/mnemonics.cpp
const SPANISH_PHRASE = repeat('pluma', 25);
const PLUS_NO_CHECKSUM = repeat('plus', 24);
const FRENCH_PHRASE = 'jungle rapport rang koala pire demain soupe queue sondage essai rustre palace truite ficher ' +
  'neveu vent sorte puma membre affirmer borner notice papier pincer ficher';

const PHRASE = VELVET.phrase;
const WORDS = PHRASE.split(' ');
const NO_CHECKSUM = WORDS.slice(0, 24).join(' ');

const prefix = (word) => word.slice(0, 3);

/** @type {[string, string, string?][]} */
const DECODE_VALID = [
  ['3-character prefixes', WORDS.map(prefix).join(' ')],
  ['extra characters after the prefix', PHRASE.replace('velvet', 'velvetxyz')],
  ['24 words without the checksum word', NO_CHECKSUM],
  ['one trailing space', PHRASE + ' '],
  ['two trailing spaces', PHRASE + '  '],
  ['a leading space', ' ' + PHRASE],
  ['a double space', PHRASE.replace(' ', '  ')],
  ['a tab separator', PHRASE.replace(' ', '\t')],
  ['a line break', PHRASE.replace(' ', '\r\n')],
  ['ideographic spaces', PHRASE.replaceAll(' ', '　')],
  ['fullwidth characters', PHRASE.replace('velvet', 'ｖｅｌｖｅｔ')],
  ['an uppercase word', PHRASE.replace('velvet', 'VELVET')],
  ['a capitalized word', PHRASE.replace('velvet', 'Velvet')],
  ['Spanish words that have English prefixes', SPANISH_PHRASE, PLUS.seed],
  ['24 repeated words without the checksum word', PLUS_NO_CHECKSUM, PLUS.seed],
];

/** @type {[string, string, string][]} */
const DECODE_INVALID = [
  ['an empty string', '', 'NUM_WORDS'],
  ['only spaces', '   ', 'NUM_WORDS'],
  ['12 words', WORDS.slice(0, 12).join(' '), 'NUM_WORDS'],
  ['13 words', WORDS.slice(0, 13).join(' '), 'NUM_WORDS'],
  ['23 words', WORDS.slice(0, 23).join(' '), 'NUM_WORDS'],
  ['26 words', PHRASE + ' zoo', 'NUM_WORDS'],
  ['an unknown word', PHRASE.replace('velvet', 'zzz'), 'UNKNOWN_WORD'],
  ['a prefix shorter than 3 characters', PHRASE.replace('velvet', 've'), 'UNKNOWN_WORD'],
  ['a prefix without the checksum word', NO_CHECKSUM.replace('velvet', 'vel'), 'UNKNOWN_WORD'],
  ['a wrong checksum word', NO_CHECKSUM + ' velvet', 'CHECKSUM'],
  ['a single word error', PHRASE.replace('giddy', 'gecko'), 'CHECKSUM'],
  ['a French phrase that is out of the 32-bit range in English', FRENCH_PHRASE, 'INVALID_SEED'],
];

const legacySeedError = (code) => ({ name: 'LegacySeedError', code });

describe('legacy mnemonic', () => {
  describe('bytesToMnemonic and mnemonicToBytes', () => {
    for (const v of VECTORS) {
      it(`round-trips ${v.name}`, () => {
        assert.equal(bytesToMnemonic(mnemonicToBytes(v.phrase, wordlist), wordlist), v.phrase);
      });
    }

    for (const v of VECTORS.filter((v) => v.seed)) {
      it(`encodes ${v.name}`, () => {
        assert.equal(bytesToMnemonic(hexToBytes(v.seed), wordlist), v.phrase);
      });

      it(`decodes ${v.name}`, () => {
        assert.equal(bytesToHex(mnemonicToBytes(v.phrase, wordlist)), v.seed);
      });
    }

    for (const [name, phrase, seed = VELVET.seed] of DECODE_VALID) {
      it(`decodes a phrase with ${name}`, () => {
        assert.equal(bytesToHex(mnemonicToBytes(phrase, wordlist)), seed);
      });
    }

    it('decodes partial words to the full words', () => {
      const words = bytesToMnemonic(mnemonicToBytes(PARTIAL_PHRASE, wordlist), wordlist).split(' ');
      assert.deepEqual(words.map(prefix), PARTIAL_PHRASE.split(' ').map(prefix));
    });

    for (const [name, phrase, code] of DECODE_INVALID) {
      it(`rejects a phrase with ${name}`, () => {
        assert.throws(() => mnemonicToBytes(phrase, wordlist), legacySeedError(code));
      });
    }

    it('keeps bytes that are not a reduced scalar', () => {
      const seed = 'ff'.repeat(32);
      assert.equal(bytesToHex(mnemonicToBytes(bytesToMnemonic(hexToBytes(seed), wordlist), wordlist)), seed);
    });

    it('round-trips random bytes', () => {
      const bytes = randomBytes(32);
      assert.deepEqual(mnemonicToBytes(bytesToMnemonic(bytes, wordlist), wordlist), bytes);
    });
  });

  describe('keys and addresses', () => {
    for (const v of VECTORS) {
      it(`derives the keys of ${v.name}`, () => {
        const keys = wallet.keysFromSeed(mnemonicToBytes(v.phrase, wordlist));
        if (v.secretViewKey) assert.equal(bytesToHex(keys.secretViewKey), v.secretViewKey);
        if (v.publicSpendKey) assert.equal(bytesToHex(keys.publicSpendKey), v.publicSpendKey);
        if (v.publicViewKey) assert.equal(bytesToHex(keys.publicViewKey), v.publicViewKey);
        if (v.address) assert.equal(wallet.getAddress(keys), v.address);
      });
    }
  });

  describe('arguments', () => {
    it('rejects an invalid wordlist', () => {
      const bytes = hexToBytes(VELVET.seed);
      for (const list of [[], wordlist.slice(1)]) {
        assert.throws(() => mnemonicToBytes(PHRASE, list), TypeError);
        assert.throws(() => bytesToMnemonic(bytes, list), TypeError);
      }
    });

    it('rejects an invalid byte length', () => {
      assert.throws(() => bytesToMnemonic(new Uint8Array(31), wordlist), RangeError);
    });
  });
});
