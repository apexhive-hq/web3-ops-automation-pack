# Security Policy

## Architecture & Scope

`web3-ops-automation-pack` is strictly read-only (`JSON-RPC` and Playwright UI verification). It never requires or handles private keys, seed phrases, or transaction signing.

Key fail-closed guarantees enforced across modules:
- **Base USDC Watcher (`pack/base-usdc-watcher/`)**: Enforces `https://` RPC URLs by default (blocking embedded credentials and link-local metadata hosts), verifies `eth_chainId`, parses `blockNumber` / `eth_blockNumber` strictly via `/^0x[0-9a-fA-F]+$/` and `BigInt` / Python `int`, and sums all matching USDC `Transfer` logs.
- **Solana USDC Verifier (`pack/solana-usdc-verifier/`)**: Enforces `https://` RPC URLs and `commitment: 'finalized'`, binds SPL `Transfer` / `TransferChecked` instruction amount + destination ATA + non-signer `reference` Pubkey, caps credited amount at `min(matchedInstructionAmount, netBalanceDelta)`, and scopes `replayKey` to transaction signature.
- **n8n Webhooks (`pack/n8n-webhooks/`)**: Requires `>= 32`-char `WEBHOOK_HMAC_SECRET`, timestamped HMAC-SHA256 verification over verified `rawPayload`, `https://` RPC URLs (`requireSafeRpcUrl`), and strict `https://` downstream webhook SSRF filtering (`requireSafeWebhookUrl`).

## Reporting a Vulnerability

Please report suspected security issues privately by emailing **apexhive.hq@proton.me** with reproduction steps and affected file paths. Do not open public issues for unpatched security vulnerabilities.
