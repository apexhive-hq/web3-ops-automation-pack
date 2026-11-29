# Web3 Ops Automation Pack

[![CI](https://github.com/apexhive-hq/web3-ops-automation-pack/actions/workflows/ci.yml/badge.svg)](https://github.com/apexhive-hq/web3-ops-automation-pack/actions/workflows/ci.yml)

Verify Base and Solana USDC payments on-chain, test wallet checkout UIs in Playwright, and wire authenticated n8n webhooks without running a custom payment backend. Ships as standalone **TypeScript (`Node.js >= 22.18 LTS`)** and **Python (`3.12+`)** modules plus a lightweight read-only `verify` CLI (`v1.0.3`), with zero private keys.

See [`pack/docs/quickstart.md`](pack/docs/quickstart.md) for integration examples, [`CHANGELOG.md`](CHANGELOG.md) for release notes, and [`SECURITY.md`](SECURITY.md) for vulnerability reporting.

## What's Included

1. **Base USDC Watcher ([`pack/base-usdc-watcher/`](pack/base-usdc-watcher/README.md))** (`src/index.ts` & `python/base_usdc_watcher.py`): Multi-RPC failover ERC-20 `Transfer` verifier (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) enforcing `https://` RPC URLs by default (explicit `allowInsecureHttp` / `allow_insecure_http` opt-in for local `http://` nodes), `eth_chainId` (`0x2105` / `expectedChainId`), strict hex `BigInt` block/confirmation checks (fail-closed), multi-log summing with explicit multi-payer `senders`/`transfers` attribution, unified SHA-256 `replayKey`, non-empty address validation, and `AbortSignal.timeout` / socket timeout + `User-Agent: web3-ops-automation-pack/1.0.3` failover.
2. **Solana USDC Verifier ([`pack/solana-usdc-verifier/`](pack/solana-usdc-verifier/README.md))** (`src/index.ts` & `python/solana_usdc_verifier.py`): Solana SPL USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) `reference` Pubkey verifier enforcing `https://` RPC URLs by default, `commitment: 'finalized'`, `maxSupportedTransactionVersion: 1` (legacy, `v0`, `v1`), non-signer & instruction-level SPL `Transfer`/`TransferChecked` reference + destination ATA + `u64` amount binding, `v0`/`v1` `loadedAddresses`, `BigInt` net token balance delta math (`amountAtomic = min(matchedInstructionAmount, netBalanceDelta)`), transaction-scoped `replayKey` generation, and `null`-result/timeout/UA multi-RPC failover.
3. **Playwright Crypto QA Harness ([`pack/playwright-crypto-qa/`](pack/playwright-crypto-qa/README.md))** (`src/harness.ts`): Drop-in Playwright `1.64.1` mock EIP-1193 `window.ethereum` + `1440x900`/`375x812` responsive & clean-console QA harness (runs against real headless Chromium when installed via `pnpm exec playwright install chromium`, with a mock-page fallback in browserless environments).
4. **n8n Webhook Templates ([`pack/n8n-webhooks/`](pack/n8n-webhooks/README.md))** (`base-usdc-payment-alert.json`, `solana-pay-invoice-webhook.json`, `validate-workflows.mjs`): Importable n8n workflows (`responseMode: "lastNode"`, n8n v2 `$binary.data` raw-body support, signed timestamp window + 32-char HMAC-SHA256 verification, replay dedup `replayKey`, parameterized `EXPECTED_AMOUNT_ATOMIC`, and trusted on-chain RPC verification) + CLI DAG/security linter:
   - **Downstream Webhook Guard (`requireSafeWebhookUrl`)**: Enforces `https://`, blocks embedded credentials, RFC1918 (`10/8`, `172.16/12`, `192.168/16`), CGNAT (`100.64/10`), `0.0.0.0/8`, `::`/`::0`, `::ffff:0:0/96`, `fe80::/10`, `fc00::/7` (incl. `fd00:ec2::254`), `169.254.0.0/16`, `.local`, `.internal`, and loopback (`ALLOW_INSECURE_HTTP_WEBHOOK=true` allows `http://` scheme only; `ALLOW_LOOPBACK_WEBHOOK=true` is a separate opt-in for loopback testing).
   - **RPC Guard (`requireSafeRpcUrl`)**: Allows valid `https://` RPC URLs while blocking embedded credentials, link-local metadata hosts (`169.254.0.0/16`, `fe80::/10`, `fd00:ec2::254`, `[::ffff:a9fe:a9fe]`), and insecure `http://` unless `ALLOW_INSECURE_HTTP_RPC=true` is explicitly set for local RPC nodes.
5. **Read-Only Verify CLI (`pack/bin/verify.mjs` & `pack/bin/verify.ts`)**: Run `cd pack && node bin/verify.mjs --help` or `pnpm run verify -- base ...` inside `pack/` (or `web3-ops-verify` when `pack/` is installed/linked as a package) to verify Base or Solana USDC payments over read-only `https://` JSON-RPC (`--allow-insecure-http-rpc` for local `http://` RPC nodes).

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
# Run from the pack/ directory: show usage or inspect a live/mock receipt over read-only JSON-RPC
cd pack && node bin/verify.mjs --help

# Base USDC receipt check (read-only https:// JSON-RPC, chainId 8453)
cd pack && node bin/verify.mjs base --tx 0xYour64HexTxHash --to 0xYourPublicSafeAddress --min-amount 10000000 --confirmations 2 --json
pnpm run verify -- base --tx 0xYour64HexTxHash --to 0xYourPublicSafeAddress --min-amount 10000000 --confirmations 2 --json

# Solana SPL USDC finalized reference check (read-only https:// JSON-RPC, supports legacy/v0/v1)
cd pack && node bin/verify.mjs solana --sig <base58_sig> --to <vault_pubkey> --ref <reference_pubkey> --min-amount 10000000 --json
```

### Running Python Modules Directly (`PYTHONPATH=.`)

Each Python module is standalone and uses standard-library modules only (`Python 3.12+`). Set `PYTHONPATH=.` inside the module's `python/` folder (or point `PYTHONPATH` at both `python/` folders from `pack/`):

```bash
# Inside pack/base-usdc-watcher/python:
cd pack/base-usdc-watcher/python && PYTHONPATH=. python -c "import base_usdc_watcher; print(base_usdc_watcher.DEFAULT_USER_AGENT)"

# Inside pack/solana-usdc-verifier/python:
cd pack/solana-usdc-verifier/python && PYTHONPATH=. python -c "import solana_usdc_verifier; print(solana_usdc_verifier.DEFAULT_USER_AGENT)"
```

## License

[MIT License](LICENSE)
