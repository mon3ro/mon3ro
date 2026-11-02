import assert from 'node:assert/strict';
import test from 'node:test';

import { hex, utf8 } from '@scure/base';

import fixtures from './fixtures.json' with { type: 'json' };
import {
  deriveKey,
  seal,
  unseal,
} from '../app/src/lib/seal.js';

const vector = {
  prf: hex.decode(fixtures.seal.prf),
  key: hex.decode(fixtures.seal.key),
  aad: fixtures.seal.aad,
  plaintext: utf8.decode(fixtures.seal.plaintext),
  data: hex.decode(fixtures.seal.data),
};

test('deriveKey is HKDF-SHA-256 with an empty salt', () => {
  assert.deepEqual(deriveKey(vector.prf), vector.key);
});

test('unseal opens the data of WebCrypto: the nonce, then the ciphertext and the tag', () => {
  assert.deepEqual(unseal(vector.key, vector.aad, vector.data), vector.plaintext);
});

test('unseal rejects another AAD', () => {
  const data = seal(vector.key, vector.aad, vector.plaintext);
  assert.deepEqual(unseal(vector.key, vector.aad, data), vector.plaintext);
  assert.throws(() => unseal(vector.key, 'id:2', data));
});

test('each seal takes a new nonce', () => {
  const nonce = () => seal(vector.key, vector.aad, vector.plaintext).subarray(0, 12);
  assert.notDeepEqual(nonce(), nonce());
});
