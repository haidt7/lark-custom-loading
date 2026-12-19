#!/usr/bin/env node
// Kiểm tra config.json trước khi deploy.
// Dùng: node scripts/validate-config.mjs [đường-dẫn-config ...] [--strict]
//   --strict  coi cảnh báo là lỗi (exit code 1)

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateConfig } from '../assets/validate.js';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const files = args.filter((a) => !a.startsWith('--'));
if (!files.length) files.push('config.json');

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const red = (s) => paint(31, s);
const yellow = (s) => paint(33, s);
const green = (s) => paint(32, s);

let failed = false;

for (const file of files) {
  const path = resolve(file);
  let config;
  try {
    config = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    console.error(red(`✖ ${file}: không đọc được JSON (${e.message})`));
    failed = true;
    continue;
  }

  const { errors, warnings, stats } = validateConfig(config);
  const head = `${file}: ${stats.routes} route, ${stats.listed} hiện trên Link Hub, ${stats.scheduled} có hẹn giờ`;

  if (errors.length) console.log(red(`✖ ${head}`));
  else if (warnings.length) console.log(yellow(`⚠ ${head}`));
  else console.log(green(`✔ ${head}`));

  for (const e of errors) console.log(red(`  lỗi     ${e}`));
  for (const w of warnings) console.log(yellow(`  cảnh báo ${w}`));

  if (errors.length || (strict && warnings.length)) failed = true;
}

process.exit(failed ? 1 : 0);
