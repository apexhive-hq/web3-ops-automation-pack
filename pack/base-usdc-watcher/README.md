# Base USDC Watcher (`base-usdc-watcher`)

Read-only TypeScript (`Node.js >= 22.18 LTS`) and Python (`3.12+`) verifier for canonical Base Mainnet USDC (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) ERC-20 `Transfer` receipts.

## Security & Verification Guarantees

- **Chain ID verification**: Calls `eth_chainId` on the active RPC and rejects mismatched chains (default `8453` / `0x2105`, configurable via `expectedChainId`).
- **Fail-closed hex & confirmation math**: `receipt.blockNumber` and `eth_blockNumber` must match `/^0x[0-9a-fA-F]+$/` and are parsed via `BigInt` (TypeScript) / arbitrary-precision `int` (Python) — invalid/missing block numbers or `minConfirmations < 1` throw rather than bypassing with `NaN`.
- **Multi-log summing & multi-payer attribution**: Sums all matching USDC `Transfer` logs to `expectedRecipient` in the receipt; sets `from`/`sender` to `null`/`None` when multiple distinct senders contributed and exposes exact `senders` and `transfers` lists.
- **Unified `replayKey`**: Both TypeScript (`computeReplayKey(chainId, txHash)`) and Python (`compute_replay_key(chain_id, tx_hash)`) emit `sha256("${chainId}:${txHash}")`.
- **Failover & HTTPS RPC enforcement**: All `rpcUrls` must use `https://` by default (rejecting credentials and link-local metadata hosts; pass `allowInsecureHttp: true` in TS, `allow_insecure_http=True` in Python, or `--allow-insecure-http-rpc` in the CLI for local `http://` RPC nodes). Retries across `rpcUrls` on HTTP/RPC errors, `null` receipts (lagging nodes), and `AbortSignal.timeout(timeoutMs)` / socket `timeout_seconds`. Both TS and Python built-in clients send `User-Agent: web3-ops-automation-pack/1.0.2` (if supplying a custom `post_json`, set an explicit `User-Agent` to avoid public RPC 403 blocks).

## Usage

### TypeScript
```ts
import { verifyBaseUsdcPayment } from './src/index.ts';

const match = await verifyBaseUsdcPayment({
  txHash: '0x...',
  expectedRecipient: '0xYourPublicSafeAddress',
  minAmountAtomic: 10_000_000n,
  rpcUrls: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'],
  expectedChainId: 8453,
  minConfirmations: 2,
  timeoutMs: 10_000
});
// Persist match.replayKey (sha256("8453:" + txHash)) in a unique DB column before fulfilling.
```

### Python (`3.12+`)
```python
from base_usdc_watcher import verify_base_usdc_payment

match = verify_base_usdc_payment(
    tx_hash="0x...",
    expected_recipient="0xYourPublicSafeAddress",
    min_amount_atomic=10_000_000,
    rpc_urls=["https://mainnet.base.org", "https://base-rpc.publicnode.com"],
    expected_chain_id=8453,
    min_confirmations=2,
    timeout_seconds=10.0,
)
# Persist match.replay_key in a unique DB column before fulfilling.
```

### Read-Only CLI
```bash
node ../bin/verify.mjs base --tx 0x... --to 0xYourPublicSafeAddress --min-amount 10000000 --confirmations 2 --json
```
