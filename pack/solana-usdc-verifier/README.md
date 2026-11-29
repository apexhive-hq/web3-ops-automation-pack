# Solana USDC Verifier (`solana-usdc-verifier`)

Read-only TypeScript (`Node.js >= 22.18 LTS`) and Python (`3.12+`) verifier for Solana SPL USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) payments using Solana Pay `reference` public keys.

## Security & Verification Guarantees

- **Finalized commitment & raw instruction decoding**: Queries `getTransaction` with `encoding: 'json'`, `commitment: 'finalized'`, and `maxSupportedTransactionVersion: 1` (supporting legacy, `v0`, and `v1` transactions). Fails closed if `instructions` are empty/missing.
- **Destination ATA + `u64` amount binding**: Builds `validRecipientDestKeys` from `preTokenBalances`/`postTokenBalances` (`owner === recipientOwner && mint === usdcMint`), decodes SPL Token `Transfer` (opcode `3`) or `TransferChecked` (opcode `12`) Base58 instruction bytes, requires `referenceKey` in trailing reference accounts (non-signer, distinct from vault and mint), and caps credited `amountAtomic` at `min(matchedInstructionAmount, netBalanceDelta)` while exposing both fields separately.
- **`v0`/`v1` ALT support**: Extracts `meta.loadedAddresses.writable` and `meta.loadedAddresses.readonly` alongside `message.accountKeys`.
- **Cross-invoice replay protection**: Exports transaction-signature-scoped `computeSolanaReplayKey(signature)` (`sha256("solana:" + signature)`).
- **Multi-RPC failover & HTTPS RPC enforcement**: All `rpcUrls` must use `https://` by default (rejecting credentials and link-local metadata hosts; pass `allowInsecureHttp: true` in TS, `allow_insecure_http=True` in Python, or `--allow-insecure-http-rpc` in the CLI for local `http://` nodes). Continues to backup endpoints on `result: null` (lagging node), HTTP/RPC errors, and `AbortSignal.timeout` / socket timeouts. Both TS and Python built-in clients send `User-Agent: web3-ops-automation-pack/1.0.2`.

## Usage

### TypeScript
```ts
import { verifySolanaUsdcPayment } from './src/index.ts';

const match = await verifySolanaUsdcPayment({
  signature: '...',
  expectedRecipientOwner: 'YourVaultPubkey',
  expectedReferenceKey: 'PerInvoiceReferencePubkey',
  minAmountAtomic: 10_000_000n,
  rpcUrls: ['https://api.mainnet-beta.solana.com'],
  maxSupportedTransactionVersion: 1,
  timeoutMs: 10_000
});
```

### Python (`3.12+`)
```python
from solana_usdc_verifier import verify_solana_usdc_payment

match = verify_solana_usdc_payment(
    signature="...",
    expected_recipient_owner="YourVaultPubkey",
    expected_reference_key="PerInvoiceReferencePubkey",
    min_amount_atomic=10_000_000,
    rpc_urls=["https://api.mainnet-beta.solana.com"],
    max_supported_transaction_version=1,
    timeout_seconds=10.0,
)
```

### Read-Only CLI
```bash
node ../bin/verify.mjs solana --sig <base58_sig> --to <vault_pubkey> --ref <reference_pubkey> --min-amount 10000000 --json
```
