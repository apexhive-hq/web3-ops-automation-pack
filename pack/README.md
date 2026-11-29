# Web3 Ops Automation Pack (`pack/`)

Verify Base and Solana USDC payments on-chain, test wallet checkout UIs in Playwright, and wire authenticated n8n webhooks without running a custom payment backend. Ships as standalone **TypeScript (`Node.js >= 22.18 LTS`)** and **Python (`3.12+`)** modules plus a lightweight read-only `verify` CLI (`v1.0.3`), with zero private keys.

## Included Modules

1. **[`base-usdc-watcher/`](base-usdc-watcher/README.md)** (`src/index.ts` & `python/base_usdc_watcher.py`): Multi-RPC failover Base ERC-20 `Transfer` receipt verifier (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) enforcing `https://` RPC URLs by default (`allowInsecureHttp` / `allow_insecure_http` for local `http://` nodes), `eth_chainId` (`8453` / `0x2105` via `expectedChainId`), strict hex `BigInt` confirmation checks (fail-closed), multi-log summing with `senders`/`transfers` attribution, unified SHA-256 `replayKey` (`computeReplayKey` / Python `compute_replay_key`), and timeout + `User-Agent: web3-ops-automation-pack/1.0.3` failover.
2. **[`solana-usdc-verifier/`](solana-usdc-verifier/README.md)** (`src/index.ts` & `python/solana_usdc_verifier.py`): Solana SPL USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) `reference` Pubkey matcher enforcing `https://` RPC URLs by default, `commitment: 'finalized'`, `maxSupportedTransactionVersion: 1` (legacy, `v0`, `v1`), non-signer & instruction-level SPL `Transfer`/`TransferChecked` destination ATA + `u64` amount binding, `v0`/`v1` `loadedAddresses`, `amountAtomic = min(matchedInstructionAmount, netBalanceDelta)` with both fields exposed, transaction-scoped `replayKey`, and `null`-result/timeout/UA multi-RPC failover.
3. **[`playwright-crypto-qa/`](playwright-crypto-qa/README.md)** (`src/harness.ts`): Playwright `1.64.1` mock EIP-1193 `window.ethereum` + `1440x900`/`375x812` responsive & clean-console QA helper (runs real headless Chromium when installed, with a mock-page fallback in browserless environments).
4. **[`n8n-webhooks/`](n8n-webhooks/README.md)** (`base-usdc-payment-alert.json`, `solana-pay-invoice-webhook.json`, `validate-workflows.mjs`): Importable n8n JSON templates (`responseMode: "lastNode"`, `$binary.data` raw-body support, signed timestamp window + 32-char HMAC-SHA256 auth, strict `new URL()` HTTPS webhook SSRF guard blocking loopback/RFC1918/CGNAT/`169.254.169.254`/`::ffff:0:0/96`/`fc00::/7`/`fe80::/10`/`.local`/`.internal`, and `https://` RPC guard allowing valid `https://` endpoints while blocking metadata hosts & insecure `http://` unless `ALLOW_INSECURE_HTTP_RPC=true`, `eth_chainId` & Solana `v1` support, `replayKey` dedup, parameterized `EXPECTED_AMOUNT_ATOMIC`) + CLI validator.
5. **`bin/verify.mjs` & `bin/verify.ts`**: Read-only terminal verifier (`node bin/verify.mjs --help`, `node bin/verify.ts --help`, `pnpm run verify -- ...`, or `web3-ops-verify` bin when `pack/` is installed/linked; RPC URLs require `https://` unless `--allow-insecure-http-rpc` is passed for local `http://` nodes).
6. **`docs/quickstart.md`**: Integration examples for Base, Solana, CLI, and n8n.

## Quickstart & Verification

```bash
pnpm install --ignore-scripts
pnpm run typecheck
pnpm test
pnpm run test:python
node n8n-webhooks/validate-workflows.mjs
node bin/verify.mjs --help
pnpm run verify --help
pnpm run verify -- base --tx 0x... --to 0xYourPublicSafeAddress --min-amount 10000000 --json
```

## License

[MIT License](LICENSE.txt)
