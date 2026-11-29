import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { BASE_MAINNET_USDC, ERC20_TRANSFER_TOPIC } from '../../base-usdc-watcher/src/index.ts';
import { SOLANA_MAINNET_USDC_MINT, encodeBase58 } from '../../solana-usdc-verifier/src/index.ts';
import { parseVerifyCliArgs, runVerifyCli } from '../verify.ts';

const execFileAsync = promisify(execFile);

const VERIFY_MJS = join(process.cwd(), 'bin', 'verify.mjs');
const VERIFY_TS = join(process.cwd(), 'bin', 'verify.ts');
const RECIPIENT = '0x2222222222222222222222222222222222222222';
const SENDER = '0x1111111111111111111111111111111111111111';
const TX_HASH = '0x' + 'aa'.repeat(32);

const SPL_TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const VAULT = '4UyTxvrcqtYEsm5LQuiD5ofEJ4bMk6XJqv6G4St3GC9F';
const REF_KEY = 'RefKey11111111111111111111111111111111111111';
const OTHER_KEY = 'RefKey22222222222222222222222222222222222222';
const SIG = '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW';

function padAddr(addr) {
  return '0x' + addr.toLowerCase().replace(/^0x/, '').padStart(64, '0');
}

function padUint(val) {
  return '0x' + val.toString(16).padStart(64, '0');
}

function encodeTransferCheckedData(amountAtomic, decimals = 6) {
  const buf = new Uint8Array(10);
  buf[0] = 12;
  let v = amountAtomic;
  for (let i = 1; i <= 8; i++) {
    buf[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  buf[9] = decimals;
  return encodeBase58(buf);
}

async function runVerifySubprocess(args, binPath = VERIFY_MJS) {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [binPath, ...args], {
      encoding: 'utf8'
    });
    return { status: 0, stdout, stderr };
  } catch (err) {
    return {
      status: typeof err.code === 'number' ? err.code : 1,
      stdout: err.stdout ?? '',
      stderr: err.stderr ?? ''
    };
  }
}

test('verify CLI --help (verify.mjs & verify.ts), leading -- stripping, and strict fail-closed parsing', async () => {
  for (const binPath of [VERIFY_MJS, VERIFY_TS]) {
    const stdout = execFileSync(process.execPath, [binPath, '--help'], { encoding: 'utf8' });
    assert.match(stdout, /web3-ops-verify/);
    assert.match(stdout, /node bin\/verify\.mjs base --tx/);
    assert.match(stdout, /node bin\/verify\.mjs solana --sig/);
    assert.match(stdout, /--allow-insecure-http-rpc/);
    assert.match(stdout, /package\.json bin/);
  }

  assert.deepEqual(parseVerifyCliArgs([]), { kind: 'help' });
  assert.deepEqual(parseVerifyCliArgs(['-h']), { kind: 'help' });
  assert.deepEqual(parseVerifyCliArgs(['--', '--help']), { kind: 'help' });

  const baseParsed = parseVerifyCliArgs([
    '--',
    'base',
    '--tx',
    TX_HASH,
    '--to',
    RECIPIENT,
    '--min-amount',
    '10000000',
    '--rpc',
    'https://rpc1.local,https://rpc2.local',
    '--chain-id',
    '8453',
    '--confirmations',
    '3',
    '--allow-insecure-http-rpc',
    '--json'
  ]);
  assert.equal(baseParsed.kind, 'base');
  assert.equal(baseParsed.expectedChainId, 8453);
  assert.equal(baseParsed.minAmountAtomic, 10_000_000n);
  assert.deepEqual(baseParsed.rpcUrls, ['https://rpc1.local', 'https://rpc2.local']);
  assert.equal(baseParsed.minConfirmations, 3);
  assert.equal(baseParsed.allowInsecureHttpRpc, true);
  assert.equal(baseParsed.json, true);

  assert.throws(() => parseVerifyCliArgs(['unknown']), /Unknown command/);
  assert.throws(() => parseVerifyCliArgs(['base', '--tx']), /Missing value/);
  assert.throws(
    () => parseVerifyCliArgs(['base', '--tx', TX_HASH, '--to', RECIPIENT, '--min-amount', '0']),
    /positive integer/
  );
  assert.throws(
    () =>
      parseVerifyCliArgs([
        'base',
        '--tx',
        TX_HASH,
        '--to',
        RECIPIENT,
        '--min-amount',
        '10',
        '--confirmations',
        '0'
      ]),
    /positive integer/
  );
  assert.throws(
    () => parseVerifyCliArgs(['solana', '--sig', SIG, '--to', VAULT, '--min-amount', '10']),
    /Missing required flag: --ref/
  );

  const errs = [];
  const code = await runVerifyCli(['base', '--bad-flag'], {
    stderr: (line) => errs.push(line)
  });
  assert.equal(code, 1);
  assert.match(errs[0], /Unknown option: --bad-flag/);
});

test('verify CLI executes read-only Base & Solana RPC checks end-to-end via verify.mjs (incl. leading --)', async () => {
  const baseSrv = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw);
      res.setHeader('content-type', 'application/json');
      if (body.method === 'eth_chainId') {
        res.end(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: '0x2105' }));
        return;
      }
      if (body.method === 'eth_blockNumber') {
        res.end(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: '0x68' }));
        return;
      }
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            status: '0x1',
            blockNumber: '0x64',
            logs: [
              {
                address: BASE_MAINNET_USDC,
                topics: [ERC20_TRANSFER_TOPIC, padAddr(SENDER), padAddr(RECIPIENT)],
                data: padUint(10_000_000n)
              }
            ]
          }
        })
      );
    });
  });

  const solSrv = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw);
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            slot: 310000001,
            version: 1,
            transaction: {
              message: {
                header: { numRequiredSignatures: 1 },
                accountKeys: [
                  'Payer111111111111111111111111111111111111111',
                  'SourceAta11111111111111111111111111111111111',
                  'DestAta1111111111111111111111111111111111111',
                  SOLANA_MAINNET_USDC_MINT,
                  VAULT,
                  SPL_TOKEN_PROGRAM,
                  REF_KEY
                ],
                instructions: [
                  {
                    programIdIndex: 5,
                    accounts: [1, 3, 2, 0, 6],
                    data: encodeTransferCheckedData(10_000_000n, 6)
                  }
                ]
              }
            },
            meta: {
              err: null,
              preTokenBalances: [
                {
                  accountIndex: 2,
                  mint: SOLANA_MAINNET_USDC_MINT,
                  owner: VAULT,
                  uiTokenAmount: { amount: '0', decimals: 6 }
                }
              ],
              postTokenBalances: [
                {
                  accountIndex: 2,
                  mint: SOLANA_MAINNET_USDC_MINT,
                  owner: VAULT,
                  uiTokenAmount: { amount: '10000000', decimals: 6 }
                }
              ]
            }
          }
        })
      );
    });
  });

  await Promise.all([
    new Promise((r) => baseSrv.listen(0, '127.0.0.1', r)),
    new Promise((r) => solSrv.listen(0, '127.0.0.1', r))
  ]);

  const baseUrl = `http://127.0.0.1:${baseSrv.address().port}`;
  const solUrl = `http://127.0.0.1:${solSrv.address().port}`;

  try {
    const baseHttpRejected = await runVerifySubprocess([
      'base',
      '--tx',
      TX_HASH,
      '--to',
      RECIPIENT,
      '--min-amount',
      '10000000',
      '--rpc',
      baseUrl
    ]);
    assert.equal(baseHttpRejected.status, 1);
    assert.match(baseHttpRejected.stderr, /must use https:\/\//);

    const baseRun = await runVerifySubprocess([
      '--',
      'base',
      '--tx',
      TX_HASH,
      '--to',
      RECIPIENT,
      '--min-amount',
      '10000000',
      '--rpc',
      baseUrl,
      '--confirmations',
      '2',
      '--allow-insecure-http-rpc',
      '--json'
    ]);
    assert.equal(baseRun.status, 0, baseRun.stderr);
    const baseJson = JSON.parse(baseRun.stdout);
    assert.equal(baseJson.chain, 'base');
    assert.equal(baseJson.chainId, 8453);
    assert.equal(baseJson.ok, true);
    assert.equal(baseJson.amountAtomic, '10000000');
    assert.equal(baseJson.confirmations, 5);
    assert.equal(baseJson.replayKey.length, 64);

    const baseFail = await runVerifySubprocess([
      'base',
      '--tx',
      TX_HASH,
      '--to',
      RECIPIENT,
      '--min-amount',
      '25000000',
      '--rpc',
      baseUrl,
      '--allow-insecure-http-rpc'
    ]);
    assert.equal(baseFail.status, 1);
    assert.match(baseFail.stderr, /No matching Base USDC/);

    const solHttpRejected = await runVerifySubprocess([
      'solana',
      '--sig',
      SIG,
      '--to',
      VAULT,
      '--ref',
      REF_KEY,
      '--min-amount',
      '10000000',
      '--rpc',
      solUrl
    ]);
    assert.equal(solHttpRejected.status, 1);
    assert.match(solHttpRejected.stderr, /must use https:\/\//);

    const solRun = await runVerifySubprocess([
      '--',
      'solana',
      '--sig',
      SIG,
      '--to',
      VAULT,
      '--ref',
      REF_KEY,
      '--min-amount',
      '10000000',
      '--rpc',
      solUrl,
      '--allow-insecure-http-rpc',
      '--json'
    ]);
    assert.equal(solRun.status, 0, solRun.stderr);
    const solJson = JSON.parse(solRun.stdout);
    assert.equal(solJson.chain, 'solana');
    assert.equal(solJson.ok, true);
    assert.equal(solJson.amountAtomic, '10000000');
    assert.equal(solJson.matchedInstructionAmount, '10000000');
    assert.equal(solJson.netBalanceDelta, '10000000');
    assert.equal(solJson.referenceKey, REF_KEY);
    assert.equal(solJson.replayKey.length, 64);

    const solFail = await runVerifySubprocess([
      'solana',
      '--sig',
      SIG,
      '--to',
      VAULT,
      '--ref',
      OTHER_KEY,
      '--min-amount',
      '10000000',
      '--rpc',
      solUrl,
      '--allow-insecure-http-rpc'
    ]);
    assert.equal(solFail.status, 1);
    assert.match(solFail.stderr, /mismatch/);
  } finally {
    baseSrv.closeAllConnections?.();
    solSrv.closeAllConnections?.();
    await Promise.all([
      new Promise((r) => baseSrv.close(() => r())),
      new Promise((r) => solSrv.close(() => r()))
    ]);
  }
});
