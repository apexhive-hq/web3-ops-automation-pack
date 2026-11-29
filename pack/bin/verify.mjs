#!/usr/bin/env node
import { runVerifyCli } from './verify.ts';

runVerifyCli(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});
