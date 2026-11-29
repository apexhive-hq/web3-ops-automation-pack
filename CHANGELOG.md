# Changelog

All notable changes to `web3-ops-automation-pack` are documented in this file.

## [1.0.3] - 2026-11-29
### Changed
- Bumped package version and `DEFAULT_USER_AGENT` (`web3-ops-automation-pack/1.0.3`) across TypeScript, Python, and n8n RPC clients.
- Cleaned stale release zip archives in `pack/scripts/build-zip.mjs` before building `web3-ops-automation-pack-v1.0.3.zip`.
- Added CI status badge, `CHANGELOG.md`, `SECURITY.md`, copy-pasteable `cd pack && node bin/verify.mjs ...` examples, `PYTHONPATH=.` Python guidance, and clarified n8n RPC vs. webhook SSRF guard scope in documentation.

## [1.0.2] - 2026-11-29
### Security & Fixed
- Enforced `https://` RPC URLs by default across TypeScript, Python, `bin/verify.ts`, and n8n workflows with explicit opt-in (`allowInsecureHttp` / `allow_insecure_http` / `--allow-insecure-http-rpc` / `ALLOW_INSECURE_HTTP_RPC=true`) for local `http://` nodes.
- Hardened n8n `requireSafeWebhookUrl` against IPv4-mapped IPv6 (`::ffff:0:0/96`), RFC1918 (`10/8`, `172.16/12`, `192.168/16`), CGNAT (`100.64/10`), `::`/`::0`, `fe80::/10`, and `fc00::/7` (including `fd00:ec2::254`), and separated `ALLOW_INSECURE_HTTP_WEBHOOK` from `ALLOW_LOOPBACK_WEBHOOK`.
- Added thin `pack/bin/verify.mjs` CLI wrapper for `web3-ops-verify` bin and updated `pack/README.md`.

## [1.0.1] - 2026-11-28
### Added & Fixed
- Added `eth_chainId` verification, multi-payer `senders`/`transfers` attribution, unified SHA-256 `replayKey`, Solana `v1` transaction support, and strict `new URL()` webhook validation.

## [1.0.0] - 2026-11-26
### Added
- Initial MIT release of Base USDC Watcher (TS + Python), Solana USDC Verifier (TS + Python), Playwright Crypto QA Harness, and authenticated n8n webhook templates.
