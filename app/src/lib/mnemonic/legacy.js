// Monero legacy mnemonic seeds (https://github.com/monero-project/monero/blob/v0.18.5.1/src/mnemonics/electrum-words.cpp).
// Only English is supported. Use `wordlist` from './legacy-english.js'.
// The seed offset (seed passphrase) is not supported.
import {
  abytes,
  createView,
  utf8ToBytes,
} from '@noble/hashes/utils.js';

const WORDLIST_SIZE = 1626;
const NUM_WORDS = 24;
const PREFIX_LENGTH = 3;
const SEED_SIZE = 32;

const ERROR_MESSAGES = {
  NUM_WORDS: 'Wrong number of words in the phrase',
  UNKNOWN_WORD: 'Unknown word in the phrase',
  CHECKSUM: 'Checksum mismatch',
  INVALID_SEED: 'Invalid word combination',
};

export class LegacySeedError extends Error {
  /** @param {keyof typeof ERROR_MESSAGES} code */
  constructor(code) {
    super(ERROR_MESSAGES[code]);
    this.name = 'LegacySeedError';
    this.code = code;
  }
}

const CRC32_TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  let crc = i;
  for (let bit = 0; bit < 8; bit++) {
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc;
});

/**
 * @param {Uint8Array} bytes
 * @returns {number}
 */
const crc32 = (bytes) => ~bytes.reduce((crc, byte) => CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8), -1) >>> 0;

/**
 * @param {string} word
 * @returns {string}
 */
const prefix = (word) => word.slice(0, PREFIX_LENGTH);

/**
 * @param {string[]} words - 24 words from the wordlist
 * @returns {number}
 */
const checksumIndex = (words) => crc32(utf8ToBytes(words.map(prefix).join(''))) % NUM_WORDS;

/** @param {readonly string[]} wordlist */
function awordlist(wordlist) {
  if (!Array.isArray(wordlist) || wordlist.length !== WORDLIST_SIZE || wordlist.some((w) => typeof w !== 'string')) {
    throw new TypeError(`wordlist: expected array of ${WORDLIST_SIZE} strings`);
  }
}

/**
 * @param {Uint8Array} bytes - 32 bytes
 * @param {readonly string[]} wordlist
 * @returns {string} 25 words
 */
export function bytesToMnemonic(bytes, wordlist) {
  abytes(bytes, SEED_SIZE, 'bytes');
  awordlist(wordlist);
  const view = createView(bytes);
  const words = [];
  for (let i = 0; i < SEED_SIZE; i += 4) {
    const x = view.getUint32(i, true);
    const quotient = Math.floor(x / WORDLIST_SIZE);
    const w1 = x % WORDLIST_SIZE;
    const w2 = (quotient + w1) % WORDLIST_SIZE;
    const w3 = (Math.floor(quotient / WORDLIST_SIZE) + w2) % WORDLIST_SIZE;
    words.push(wordlist[w1], wordlist[w2], wordlist[w3]);
  }
  words.push(words[checksumIndex(words)]);
  return words.join(' ');
}

/**
 * @param {string} mnemonic - 25 words, or 24 words without the checksum word, as the user typed them
 * @param {readonly string[]} wordlist
 * @returns {Uint8Array} 32 bytes
 * @throws {LegacySeedError}
 */
export function mnemonicToBytes(mnemonic, wordlist) {
  awordlist(wordlist);
  const input = mnemonic.normalize('NFKD').trim().toLowerCase().split(/\s+/);
  const hasChecksum = input.length === NUM_WORDS + 1;
  if (input.length !== NUM_WORDS && !hasChecksum) {
    throw new LegacySeedError('NUM_WORDS');
  }
  const indices = input.map((word) => {
    const index = hasChecksum
      ? wordlist.findIndex((w) => prefix(w) === prefix(word))
      : wordlist.indexOf(word);
    if (index < 0) {
      throw new LegacySeedError('UNKNOWN_WORD');
    }
    return index;
  });
  if (hasChecksum) {
    const words = indices.slice(0, NUM_WORDS).map((index) => wordlist[index]);
    if (prefix(words[checksumIndex(words)]) !== prefix(input[NUM_WORDS])) {
      throw new LegacySeedError('CHECKSUM');
    }
  }
  const bytes = new Uint8Array(SEED_SIZE);
  const view = createView(bytes);
  for (let i = 0; i < NUM_WORDS; i += 3) {
    const [w1, w2, w3] = indices.slice(i, i + 3);
    const x = w1 +
      WORDLIST_SIZE * ((WORDLIST_SIZE - w1 + w2) % WORDLIST_SIZE) +
      WORDLIST_SIZE * WORDLIST_SIZE * ((WORDLIST_SIZE - w2 + w3) % WORDLIST_SIZE);
    // C++ detects this case with uint32 overflow, which JS numbers do not have.
    if (x > 0xffffffff) {
      throw new LegacySeedError('INVALID_SEED');
    }
    view.setUint32((i / 3) * 4, x, true);
  }
  return bytes;
}
