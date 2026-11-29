# Playwright Crypto QA Harness (`playwright-crypto-qa`)

Drop-in Playwright (`1.64.1`) helpers (`src/harness.ts`) for testing Web3 wallet checkout UIs without real keys or browser extensions.

## Included Helpers

- `injectMockEthereum(page, config)`: Injects an EIP-1193 `window.ethereum` provider supporting `eth_requestAccounts`, `eth_accounts`, `eth_chainId`, `wallet_switchEthereumChain`, `eth_sendTransaction`, and `personal_sign`, while recording calls in `window.__mockWalletCalls`.
- `assertResponsiveAndCleanConsole(page, url, viewports)`: Verifies HTTP `2xx` loading, zero horizontal overflow (`scrollWidth <= innerWidth`) across desktop (`1440x900`) and mobile (`375x812`) viewports, and zero `console.error` or `pageerror` events.

## Usage

```ts
import { chromium } from 'playwright';
import { assertResponsiveAndCleanConsole, injectMockEthereum } from './src/harness.ts';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

await injectMockEthereum(page, {
  address: '0x1111111111111111111111111111111111111111',
  txHashToReturn: '0x' + 'cc'.repeat(32),
  signatureToReturn: '0x' + 'dd'.repeat(65)
});

await assertResponsiveAndCleanConsole(page, 'http://127.0.0.1:4120');
await browser.close();
```

Install Chromium when running real browser tests:

```bash
pnpm exec playwright install chromium
```
