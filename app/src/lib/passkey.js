// A passkey with the PRF extension gives a secret that only this passkey can give again. The wallet
// does not use the signature: there is no server, so the challenge is random.

import { base64urlnopad } from '@scure/base';
import { randomBytes } from '@noble/hashes/utils.js';

import { PasskeyError } from './errors.js';

/**
 * @param {PublicKeyCredential} credential
 * @returns {Uint8Array | undefined} undefined when the authenticator does not give the PRF output
 */
function prfResult(credential) {
  const first = credential.getClientExtensionResults().prf?.results?.first;
  return first && new Uint8Array(/** @type {ArrayBuffer} */ (first));
}

/**
 * @param {() => Promise<Credential | null>} request
 * @returns {Promise<PublicKeyCredential>}
 * @throws {PasskeyError} cancelled on NotAllowedError: the browser gives it for a cancel and for a passkey
 *   that is not there, and does not tell which
 */
async function call(request) {
  try {
    return /** @type {PublicKeyCredential} */ (await request());
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      throw new PasskeyError('cancelled', { cause: error });
    }
    throw error;
  }
}

/**
 * False only when the browser says that it has no PRF. Without an answer, the passkey itself tells.
 * @returns {Promise<boolean>}
 */
export async function isSupported() {
  if (!window.PublicKeyCredential) {
    return false;
  }
  const capabilities = await PublicKeyCredential.getClientCapabilities?.();
  return capabilities?.['extension:prf'] !== false;
}

/**
 * @param {Uint8Array<ArrayBuffer>} credentialId
 * @param {Uint8Array<ArrayBuffer>} salt
 * @returns {Promise<Uint8Array>} 32 bytes
 */
export async function evaluate(credentialId, salt) {
  const credential = await call(() => navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [{ type: 'public-key', id: credentialId }],
      userVerification: 'required',
      extensions: { prf: { eval: { first: salt } } },
    },
  }));
  const prf = prfResult(credential);
  if (!prf) {
    throw new PasskeyError('unsupported');
  }
  return prf;
}

/**
 * Asks the password manager to remove a passkey that the wallet does not use. It is only a request:
 * a failure changes nothing for the wallet.
 * @param {Uint8Array<ArrayBuffer>} credentialId
 */
export async function forget(credentialId) {
  try {
    await PublicKeyCredential.signalUnknownCredential?.({
      rpId: location.hostname,
      credentialId: base64urlnopad.encode(credentialId),
    });
  } catch {
    // The passkey stays in the manager.
  }
}

/**
 * Asks the password manager to show the new name of the wallet. It is only a request: a failure changes
 * nothing for the wallet.
 * @param {Uint8Array<ArrayBuffer>} userId
 * @param {string} name
 * @returns {Promise<void>}
 */
export async function rename(userId, name) {
  try {
    await PublicKeyCredential.signalCurrentUserDetails?.({
      rpId: location.hostname,
      userId: base64urlnopad.encode(userId),
      name,
      displayName: name,
    });
  } catch {
    // The passkey keeps the old name.
  }
}

/**
 * Some authenticators give the PRF output only on get and not on create, so then a get follows.
 * @param {Uint8Array<ArrayBuffer>} salt
 * @param {string} name
 * @returns {Promise<{
 *   credentialId: Uint8Array<ArrayBuffer>,
 *   userId: Uint8Array<ArrayBuffer>,
 *   prf: Uint8Array,
 * }>}
 */
export async function register(salt, name) {
  const userId = randomBytes(16);
  const credential = await call(() => navigator.credentials.create({
    publicKey: {
      rp: { name: 'mon3ro' },
      user: {
        id: userId,
        name,
        displayName: name,
      },
      challenge: randomBytes(32),
      pubKeyCredParams: [-8, -7, -257].map((alg) => ({ type: 'public-key', alg })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      attestation: 'none',
      extensions: { prf: { eval: { first: salt } } },
    },
  }));
  const credentialId = new Uint8Array(credential.rawId);
  try {
    if (credential.getClientExtensionResults().prf?.enabled === false) {
      throw new PasskeyError('unsupported');
    }
    return {
      credentialId,
      userId,
      prf: prfResult(credential) ?? await evaluate(credentialId, salt),
    };
  } catch (error) {
    // The wallet does not keep this passkey, so it must not stay in the manager.
    await forget(credentialId);
    throw error;
  }
}
