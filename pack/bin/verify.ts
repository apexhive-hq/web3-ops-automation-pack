#!/usr/bin/env node
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BASE_MAINNET_CHAIN_ID,
  BASE_MAINNET_USDC,
  verifyBaseUsdcPayment
} from '../base-usdc-watcher/src/index.ts';
import {
  DEFAULT_MAX_SUPPORTED_TX_VERSION,
  SOLANA_MAINNET_USDC_MINT,
  verifySolanaUsdcPayment
} from '../solana-usdc-verifier/src/index.ts';

export const DEFAULT_BASE_RPC_URLS = ['https://mainnet.base.org'];
export const DEFAULT_SOLANA_RPC_URLS = ['https://api.mainnet-beta.solana.com'];

const POSITIVE_INT_RE = /^[1-9][0-9]*$/;
const NON_NEGATIVE_INT_RE = /^(0|[1-9][0-9]*)$/;

export type ParsedVerifyCommand =
  | { kind: 'help' }
  | {
      kind: 'base';
      txHash: string;
      expectedRecipient: string;
      minAmountAtomic: bigint;
      rpcUrls: string[];
      expectedChainId: number;
      minConfirmations: number;
      usdcContract: string;
      expectedSender?: string;
      timeoutMs: number;
      allowInsecureHttpRpc: boolean;
      json: boolean;
    }
  | {
      kind: 'solana';
      signature: string;
      expectedRecipientOwner: string;
      expectedReferenceKey: string;
      minAmountAtomic: bigint;
      rpcUrls: string[];
      usdcMint: string;
      maxSupportedTransactionVersion: number;
      timeoutMs: number;
      allowInsecureHttpRpc: boolean;
      json: boolean;
    };

export const HELP_TEXT = `web3-ops-verify — Read-only Base & Solana USDC payment verification CLI

Usage:
  node bin/verify.mjs --help
  node bin/verify.mjs base --tx <0x64hex> --to <0x40hex> --min-amount <atomic> [--rpc <url> ...] [--chain-id <id>] [--confirmations <n>] [--usdc-contract <0x40hex>] [--sender <0x40hex>] [--timeout-ms <ms>] [--allow-insecure-http-rpc] [--json]
  node bin/verify.mjs solana --sig <base58> --to <pubkey> --ref <pubkey> --min-amount <atomic> [--rpc <url> ...] [--usdc-mint <pubkey>] [--max-tx-version <n>] [--timeout-ms <ms>] [--allow-insecure-http-rpc] [--json]

Notes:
  - Strictly read-only JSON-RPC verification. Zero private keys or transaction signing.
  - Supports web3-ops-verify (package.json bin in pack/), node bin/verify.mjs, node bin/verify.ts, or pnpm run verify -- base ... (leading '--' separators are stripped automatically).
  - Default Base RPC: ${DEFAULT_BASE_RPC_URLS[0]} (expectedChainId=${BASE_MAINNET_CHAIN_ID})
  - Default Solana RPC: ${DEFAULT_SOLANA_RPC_URLS[0]} (maxSupportedTransactionVersion=${DEFAULT_MAX_SUPPORTED_TX_VERSION})
  - RPC URLs must use https:// by default; pass --allow-insecure-http-rpc only for trusted local http:// RPC nodes.
  - Pass multiple --rpc flags (or comma-separated URLs) for multi-RPC failover.
`;

function takeFlagValue(argv: string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (typeof next !== 'string' || next.length === 0 || next.startsWith('--')) {
    throw new Error(`Missing value for ${flag}`);
  }
  return next;
}

function parsePositiveBigInt(raw: string | undefined, flag: string): bigint {
  if (!raw || !POSITIVE_INT_RE.test(raw.trim())) {
    throw new Error(`${flag} must be a positive integer atomic amount`);
  }
  return BigInt(raw.trim());
}

function parsePositiveInt(raw: string | undefined, fallback: number, flag: string): number {
  if (raw === undefined) return fallback;
  if (!POSITIVE_INT_RE.test(raw.trim())) {
    throw new Error(`${flag} must be a positive integer`);
  }
  const parsed = Number(raw.trim());
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`${flag} exceeds safe integer range`);
  }
  return parsed;
}

function parseNonNegativeInt(raw: string | undefined, fallback: number, flag: string): number {
  if (raw === undefined) return fallback;
  if (!NON_NEGATIVE_INT_RE.test(raw.trim())) {
    throw new Error(`${flag} must be a non-negative integer`);
  }
  const parsed = Number(raw.trim());
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`${flag} exceeds safe integer range`);
  }
  return parsed;
}

export function parseVerifyCliArgs(argv: string[]): ParsedVerifyCommand {
  const args = [...argv];
  while (args[0] === '--') {
    args.shift();
  }

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    return { kind: 'help' };
  }

  const subcommand = args[0];
  if (subcommand !== 'base' && subcommand !== 'solana') {
    throw new Error(`Unknown command "${subcommand}". Expected "base", "solana", or "--help".`);
  }

  const values = new Map<string, string>();
  const rpcs: string[] = [];
  let json = false;
  let allowInsecureHttpRpc = false;

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--json') {
      json = true;
      continue;
    }
    if (arg === '--allow-insecure-http-rpc') {
      allowInsecureHttpRpc = true;
      continue;
    }
    if (arg === '--rpc') {
      const raw = takeFlagValue(args, i, arg);
      for (const part of raw.split(',')) {
        const trimmed = part.trim();
        if (trimmed) rpcs.push(trimmed);
      }
      i += 1;
      continue;
    }
    if (
      arg === '--tx' ||
      arg === '--sig' ||
      arg === '--to' ||
      arg === '--ref' ||
      arg === '--min-amount' ||
      arg === '--chain-id' ||
      arg === '--confirmations' ||
      arg === '--usdc-contract' ||
      arg === '--usdc-mint' ||
      arg === '--sender' ||
      arg === '--max-tx-version' ||
      arg === '--timeout-ms'
    ) {
      values.set(arg, takeFlagValue(args, i, arg));
      i += 1;
      continue;
    }
    throw new Error(`Unknown option: ${arg}`);
  }

  const timeoutMs = parsePositiveInt(values.get('--timeout-ms'), 10_000, '--timeout-ms');

  if (subcommand === 'base') {
    const txHash = values.get('--tx');
    const expectedRecipient = values.get('--to');
    if (!txHash) throw new Error('Missing required flag: --tx');
    if (!expectedRecipient) throw new Error('Missing required flag: --to');
    return {
      kind: 'base',
      txHash,
      expectedRecipient,
      minAmountAtomic: parsePositiveBigInt(values.get('--min-amount'), '--min-amount'),
      rpcUrls: rpcs.length > 0 ? rpcs : [...DEFAULT_BASE_RPC_URLS],
      expectedChainId: parsePositiveInt(
        values.get('--chain-id'),
        BASE_MAINNET_CHAIN_ID,
        '--chain-id'
      ),
      minConfirmations: parsePositiveInt(values.get('--confirmations'), 2, '--confirmations'),
      usdcContract: values.get('--usdc-contract') ?? BASE_MAINNET_USDC,
      expectedSender: values.get('--sender'),
      timeoutMs,
      allowInsecureHttpRpc,
      json
    };
  }

  const signature = values.get('--sig');
  const expectedRecipientOwner = values.get('--to');
  const expectedReferenceKey = values.get('--ref');
  if (!signature) throw new Error('Missing required flag: --sig');
  if (!expectedRecipientOwner) throw new Error('Missing required flag: --to');
  if (!expectedReferenceKey) throw new Error('Missing required flag: --ref');
  return {
    kind: 'solana',
    signature,
    expectedRecipientOwner,
    expectedReferenceKey,
    minAmountAtomic: parsePositiveBigInt(values.get('--min-amount'), '--min-amount'),
    rpcUrls: rpcs.length > 0 ? rpcs : [...DEFAULT_SOLANA_RPC_URLS],
    usdcMint: values.get('--usdc-mint') ?? SOLANA_MAINNET_USDC_MINT,
    maxSupportedTransactionVersion: parseNonNegativeInt(
      values.get('--max-tx-version'),
      DEFAULT_MAX_SUPPORTED_TX_VERSION,
      '--max-tx-version'
    ),
    timeoutMs,
    allowInsecureHttpRpc,
    json
  };
}

export interface VerifyCliDeps {
  fetchImpl?: typeof fetch;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
}

export async function runVerifyCli(
  argv: string[],
  deps: VerifyCliDeps = {}
): Promise<number> {
  const stdout = deps.stdout ?? ((line: string) => console.log(line));
  const stderr = deps.stderr ?? ((line: string) => console.error(line));

  let parsed: ParsedVerifyCommand;
  try {
    parsed = parseVerifyCliArgs(argv);
  } catch (err) {
    stderr(`Error: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }

  if (parsed.kind === 'help') {
    stdout(HELP_TEXT.trimEnd());
    return 0;
  }

  try {
    if (parsed.kind === 'base') {
      const match = await verifyBaseUsdcPayment({
        txHash: parsed.txHash,
        expectedRecipient: parsed.expectedRecipient,
        minAmountAtomic: parsed.minAmountAtomic,
        rpcUrls: parsed.rpcUrls,
        expectedChainId: parsed.expectedChainId,
        minConfirmations: parsed.minConfirmations,
        usdcContract: parsed.usdcContract,
        expectedSender: parsed.expectedSender,
        timeoutMs: parsed.timeoutMs,
        allowInsecureHttp: parsed.allowInsecureHttpRpc,
        fetchImpl: deps.fetchImpl
      });
      const out = {
        chain: 'base',
        chainId: match.chainId,
        ok: true,
        txHash: match.txHash,
        replayKey: match.replayKey,
        rpcUrl: match.rpcUrl,
        from: match.from,
        senders: match.senders,
        transfers: match.transfers.map((t) => ({
          from: t.from,
          amountAtomic: t.amountAtomic.toString()
        })),
        to: match.to,
        amountAtomic: match.amountAtomic.toString(),
        confirmations: match.confirmations,
        blockNumber: match.blockNumber
      };
      stdout(
        parsed.json
          ? JSON.stringify(out, null, 2)
          : `PASS base chainId=${out.chainId} tx=${out.txHash} to=${out.to} amountAtomic=${out.amountAtomic} confirmations=${out.confirmations} rpc=${out.rpcUrl}`
      );
      return 0;
    }

    const match = await verifySolanaUsdcPayment({
      signature: parsed.signature,
      expectedRecipientOwner: parsed.expectedRecipientOwner,
      expectedReferenceKey: parsed.expectedReferenceKey,
      minAmountAtomic: parsed.minAmountAtomic,
      rpcUrls: parsed.rpcUrls,
      usdcMint: parsed.usdcMint,
      maxSupportedTransactionVersion: parsed.maxSupportedTransactionVersion,
      timeoutMs: parsed.timeoutMs,
      allowInsecureHttp: parsed.allowInsecureHttpRpc,
      fetchImpl: deps.fetchImpl
    });
    const out = {
      chain: 'solana',
      ok: true,
      signature: match.signature,
      replayKey: match.replayKey,
      rpcUrl: match.rpcUrl,
      recipientOwner: match.recipientOwner,
      referenceKey: match.referenceKey,
      amountAtomic: match.amountAtomic.toString(),
      matchedInstructionAmount: match.matchedInstructionAmount.toString(),
      netBalanceDelta: match.netBalanceDelta.toString(),
      slot: match.slot
    };
    stdout(
      parsed.json
        ? JSON.stringify(out, null, 2)
        : `PASS solana sig=${out.signature} to=${out.recipientOwner} ref=${out.referenceKey} amountAtomic=${out.amountAtomic} slot=${out.slot} rpc=${out.rpcUrl}`
    );
    return 0;
  } catch (err) {
    stderr(`Verification failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

const isMain =
  typeof process.argv[1] === 'string' &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  runVerifyCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
