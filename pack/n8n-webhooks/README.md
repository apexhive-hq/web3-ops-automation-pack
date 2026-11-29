# n8n Webhook Templates (`n8n-webhooks`)

Importable n8n workflow JSONs and a CLI structural/security linter (`validate-workflows.mjs`) for Base and Solana USDC payment alerts.

## Workflows

1. **`base-usdc-payment-alert.json`**: Verifies signed timestamp + 32-char HMAC-SHA256 (`x-webhook-timestamp` + `x-webhook-signature`), validates `OPS_ALERT_WEBHOOK_URL` via `requireSafeWebhookUrl` (`https://` only, always blocking RFC1918, CGNAT `100.64/10`, `0.0.0.0/8`, `::`/`::0`, `::ffff:0:0/96`, `fe80::/10`, `fc00::/7` incl. `fd00:ec2::254`, `169.254.0.0/16`, `.local`, `.internal`, and embedded credentials; loopback blocked unless `ALLOW_LOOPBACK_WEBHOOK=true`), validates `BASE_RPC_URL` via `requireSafeRpcUrl` (allows valid `https://` RPC URLs while blocking embedded credentials, link-local metadata hosts, and insecure `http://` unless `ALLOW_INSECURE_HTTP_RPC=true`), parses verified `rawPayload` (`$binary.data` for n8n v2 `rawBody: true`), checks `eth_chainId` (`EXPECTED_CHAIN_ID` default `8453`), fetches `eth_getTransactionReceipt` & `eth_blockNumber` with `AbortSignal.timeout(10000)`, sums Base USDC `Transfer` logs, computes SHA-256 `replayKey`, and posts verified alerts (`specifyBody: "json"`) via `responseMode: "lastNode"`.
2. **`solana-pay-invoice-webhook.json`**: Verifies signed timestamp + 32-char HMAC-SHA256, applies the same `requireSafeWebhookUrl` guard on `FULFILLMENT_WEBHOOK_URL` and `requireSafeRpcUrl` guard on `SOLANA_RPC_URL` (valid `https://` RPC endpoints allowed; metadata hosts and insecure `http://` blocked unless `ALLOW_INSECURE_HTTP_RPC=true`), queries Solana `getTransaction` (`encoding: 'json'`, `commitment: 'finalized'`, `maxSupportedTransactionVersion: 1`), verifies SPL `Transfer`/`TransferChecked` destination ATA, `u64` amount, trailing `reference` key, `v0`/`v1` `loadedAddresses`, and caps `amountAtomic` at `min(matchedInstructionAmount, netBalanceDelta)` before posting fulfillment webhooks.

## Required Environment Variables (Fail-Closed)

- Shared: `WEBHOOK_HMAC_SECRET` (`>= 32` chars), `EXPECTED_AMOUNT_ATOMIC` (positive integer string), `MAX_WEBHOOK_AGE_SECONDS` (default `"300"`), `ALLOW_INSECURE_HTTP_WEBHOOK` (default `"false"`; allows `http://` webhook scheme only without disabling private/metadata/loopback IP blocking), `ALLOW_LOOPBACK_WEBHOOK` (default `"false"`; explicit opt-in for `localhost`/`127.0.0.1`/`::1` webhook testing only), `ALLOW_INSECURE_HTTP_RPC` (default `"false"`; explicit opt-in for local `http://` RPC nodes).
- Base: `PAY_TO_EVM_ADDRESS`, `BASE_RPC_URL` (`https://...`), `EXPECTED_CHAIN_ID` (default `"8453"`), `MIN_CONFIRMATIONS` (default `"2"`), `OPS_ALERT_WEBHOOK_URL` (`https://...`).
- Solana: `SOLANA_RECEIVE_ADDRESS`, `EXPECTED_REFERENCE_KEY` (or `ALLOW_SIGNED_PAYLOAD_REFERENCE=true` for signed per-invoice `expectedReferenceKey`), `SOLANA_RPC_URL` (`https://...`), `MAX_SUPPORTED_TX_VERSION` (default `"1"`), `FULFILLMENT_WEBHOOK_URL` (`https://...`).

> **Note:** `$getWorkflowStaticData('global').seenReplayKeys` provides bounded single-instance dedup only. Downstream fulfillment receivers must still enforce an atomic unique key / `SET NX` lock on `$json.replayKey`.

## Validate Locally

```bash
node n8n-webhooks/validate-workflows.mjs
```
