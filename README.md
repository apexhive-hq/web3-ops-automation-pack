# Web3 Ops Automation Pack

Verify Base and Solana USDC payments on-chain, test wallet checkout UIs in Playwright, and wire authenticated n8n webhooks without running a custom payment backend. Ships as standalone **TypeScript (`Node.js >= 22.18 LTS`)** and **Python (`3.12+`)** modules plus a lightweight read-only `verify` CLI (`v1.0.2`), with zero private keys.

## What's Included

1. **Base USDC Watcher ([`pack/base-usdc-watcher/`](pack/base-usdc-watcher/README.md))** (`src/index.ts` & `python/base_usdc_watcher.py`): Multi-RPC failover ERC-20 `Transfer` verifier (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) enforcing `https://` RPC URLs by default (explicit `allowInsecureHttp` / `allow_insecure_http` opt-in for local `http://` nodes), `eth_chainId` (`0x2105` / `expectedChainId`), strict hex `BigInt` block/confirmation checks (fail-closed), multi-log summing with explicit multi-payer `senders`/`transfers` attribution, unified SHA-256 `replayKey`, non-empty address validation, and `AbortSignal.timeout` / socket timeout + `User-Agent: web3-ops-automation-pack/1.0.2` failover.
2. **Solana USDC Verifier ([`pack/solana-usdc-verifier/`](pack/solana-usdc-verifier/README.md))** (`src/index.ts` & `python/solana_usdc_verifier.py`): Solana SPL USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) `reference` Pubkey verifier enforcing `https://` RPC URLs by default, `commitment: 'finalized'`, `maxSupportedTransactionVersion: 1` (legacy, `v0`, `v1`), non-signer & instruction-level SPL `Transfer`/`TransferChecked` reference + destination ATA + `u64` amount binding, `v0`/`v1` `loadedAddresses`, `BigInt` net token balance delta math (`amountAtomic = min(matchedInstructionAmount, netBalanceDelta)`), transaction-scoped `replayKey` generation, and `null`-result/timeout/UA multi-RPC failover.
3. **Playwright Crypto QA Harness ([`pack/playwright-crypto-qa/`](pack/playwright-crypto-qa/README.md))** (`src/harness.ts`): Drop-in Playwright `1.64.1` mock EIP-1193 `window.ethereum` + `1440x900`/`375x812` responsive & clean-console QA harness (runs against real headless Chromium when installed via `pnpm exec playwright install chromium`, with a mock-page fallback in browserless environments).
4. **n8n Webhook Templates ([`pack/n8n-webhooks/`](pack/n8n-webhooks/README.md))** (`base-usdc-payment-alert.json`, `solana-pay-invoice-webhook.json`, `validate-workflows.mjs`): Importable n8n workflows (`responseMode: "lastNode"`, n8n v2 `$binary.data` raw-body support, signed timestamp window + 32-char HMAC-SHA256 verification, strict `new URL()` HTTPS webhook & RPC URL SSRF guard blocking loopback, RFC1918, CGNAT, link-local/`169.254.169.254`, `::ffff:0:0/96`, `fc00::/7`, `fe80::/10`, and `.local`/`.internal` with separate `ALLOW_INSECURE_HTTP_WEBHOOK` / `ALLOW_LOOPBACK_WEBHOOK` / `ALLOW_INSECURE_HTTP_RPC` opt-ins, replay dedup `replayKey`, parameterized `EXPECTED_AMOUNT_ATOMIC`, and trusted on-chain RPC verification) + CLI DAG/security linter.
5. **Read-Only Verify CLI (`pack/bin/verify.mjs` & `pack/bin/verify.ts`)**: Run `node bin/verify.mjs --help` or `pnpm run verify -- base ...` inside `pack/` (or `web3-ops-verify` when `pack/` is installed/linked as a package) to verify Base or Solana USDC payments over read-only `https://` JSON-RPC (`--allow-insecure-http-rpc` for local `http://` RPC nodes).

## Quickstart

```bash
git clone https://github.com/apexhive-hq/web3-ops-automation-pack.git
cd web3-ops-automation-pack/pack
pnpm install --ignore-scripts
pnpm run typecheck
pnpm test
pnpm run test:python
node n8n-webhooks/validate-workflows.mjs
node bin/verify.mjs --help
pnpm run verify --help
```

### Read-Only CLI Examples

```bash
# Base USDC receipt check (read-only JSON-RPC, chainId 8453)
node bin/verify.mjs base --tx 0x... --to 0xYourPublicSafeAddress --min-amount 10000000 --confirmations 2 --json
pnpm run verify -- base --tx 0x... --to 0xYourPublicSafeAddress --min-amount 10000000 --confirmations 2 --json

# Solana SPL USDC finalized reference check (read-only JSON-RPC, supports legacy/v0/v1)
node bin/verify.mjs solana --sig <base58_sig> --to <vault_pubkey> --ref <reference_pubkey> --min-amount 10000000 --json
```

## License

[MIT License](LICENSE)
