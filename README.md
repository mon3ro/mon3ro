# mon3ro

A Monero wallet in the browser. You do not need to run a node or sync the blockchain.

## Features

- [x] Nothing to install: works in a recent Chrome, Safari, or Firefox on your phone or computer.
- [x] No sign-up, no KYC: no account, no email, no phone number, no identity check.
- [x] Cryptography in pure JS, no WASM. Fonts and code are in the build, and nothing loads from third-party CDNs.
- [x] Your keys: the spend key is created in the browser and never leaves your device. The browser signs transactions itself.
- [x] Passkey instead of a password: the wallet is stored on your device, encrypted with a key from your passkey. Unlock it with Face ID, Touch ID, Windows Hello, or a security key.
- [x] Secret keys only for the operation: the wallet unlocks the secret keys with your passkey only to sign in, send, and sync, and then forgets them immediately.
- [x] Recovery phrases from all popular wallets:
  - Polyseed, 16 words;
  - the phrase of the official Monero wallet, 25 words;
  - BIP39, 12–24 words.
- [x] Polyseed for a new wallet: the phrase contains the date when you created the wallet, so you do not need to remember a block height.
- [x] Amount in XMR or in one of 17 fiat currencies.

## Configuration

The build reads `.env` in the repository root. The file is not in git, and there are no default values: without it `npm run dev` and `npm run build` stop with an error. `VITE_NETWORK` is `regtest` or `mainnet`. For the regtest stack below:

```sh
VITE_NETWORK=regtest
VITE_LWS_URL=http://127.0.0.1:8443
VITE_NODE_URL=http://127.0.0.1:18081
VITE_PRICE_URL=https://price.example.com
```

Development page (only in `npm run dev`): `/design`.

Open the dev server at `http://localhost:5173`, not at `127.0.0.1`: the wallet is kept under a passkey, and WebAuthn does not accept an IP address as the relying party ID. The browser must support passkeys with the PRF extension.

## Regtest stack

Local monerod and LWS for tests (`compose.yaml`). Run the commands in the repository root.

Start and stop:

```sh
docker compose up -d
docker compose logs -f lws
docker compose stop
docker compose down
rm -rf regtest    # delete the chain and the LWS database, after down
```

Mine blocks. The address is the mainnet address of the BIP39 test mnemonic `abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about`, so the wallet can open the coins. Coinbase outputs unlock after 60 blocks, so mine at least 100 blocks on a new chain.

```sh
curl -s http://127.0.0.1:18081/json_rpc -d '{"method":"generateblocks","params":{"amount_of_blocks":10,"wallet_address":"41zKDTC9HEKJC3uwDW8K6mg5XCgczYKph4ZZLMcibQkFXdKWLp1F53UYoWPAwgD7XHeGZPLnQnGZ2dpbPmfS5RmP8Tq5uWn"}}'
```

Other commands:

```sh
# chain height
curl -s http://127.0.0.1:18081/json_rpc -d '{"method":"get_block_count"}'

# transaction pool: show, clear
curl -s http://127.0.0.1:18081/get_transaction_pool
curl -s http://127.0.0.1:18081/json_rpc -d '{"method":"flush_txpool"}'

# LWS connection and chain height
curl -s http://127.0.0.1:8443/get_version -d '{}'
curl -s http://127.0.0.1:8443/daemon_status -d '{}'

# LWS accounts and requests, rescan an account from a height
docker compose exec lws monero-lws-admin list_accounts
docker compose exec lws monero-lws-admin list_requests
docker compose exec lws monero-lws-admin rescan <height> <address>
```
