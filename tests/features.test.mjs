import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolvePlan, forwardParams, paramMatches, scheduleState, parseBool, buildShareUrl } from '../assets/core.js';
import { validateConfig } from '../assets/validate.js';
import { hubEntries, fold } from '../assets/links.js';

const example = JSON.parse(readFileSync(new URL('../config.example.json', import.meta.url), 'utf8'));
const real = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const T = (s) => Date.parse(s);

// ---------- 1. Hẹn giờ ----------
test('hẹn giờ: chưa mở, đang mở, đã đóng có closedTo', () => {
  const before = resolvePlan(example, '?r=dang-ky-workshop', '', T('2027-01-01T00:00:00+07:00'));
  assert.equal(before.ok, false);
  assert.equal(before.error, 'not_open_yet');
  assert.equal(before.date, T('2027-01-05T08:00:00+07:00'));

  const during = resolvePlan(example, '?r=dang-ky-workshop', '', T('2027-01-10T00:00:00+07:00'));
  assert.equal(during.ok, true);
  assert.equal(during.closed, false);
  assert.equal(during.resource.type, 'base_form');
  assert.equal(during.activeUntil, T('2027-01-31T17:00:00+07:00'));

  const after = resolvePlan(example, '?r=dang-ky-workshop', '', T('2027-02-01T00:00:00+07:00'));
  assert.equal(after.ok, true);
  assert.equal(after.closed, true);
  assert.equal(after.resource.type, 'wiki');
  assert.equal(after.title, 'Đã hết hạn đăng ký');
  assert.deepEqual(after.steps, []);
  assert.equal(after.activeUntil, null);
});

test('hẹn giờ: đã đóng và không có closedTo → báo lỗi closed', () => {
  const cfg = { routes: { x: { to: 'https://a.larksuite.com/docx/1', activeUntil: '2020-01-01T00:00:00Z' } } };
  const plan = resolvePlan(cfg, '?r=x');
  assert.equal(plan.error, 'closed');
  assert.equal(plan.date, T('2020-01-01T00:00:00Z'));
});

test('hẹn giờ: closedTo vẫn phải qua allowlist', () => {
  const cfg = { routes: { x: { to: 'https://a.larksuite.com/docx/1', activeUntil: '2020-01-01T00:00:00Z', closedTo: 'https://evil.example' } } };
  assert.equal(resolvePlan(cfg, '?r=x').error, 'host_not_allowed');
});

test('scheduleState: mốc đóng tính là đã đóng; ngày sai bị bỏ qua', () => {
  assert.equal(scheduleState({ activeUntil: '2027-01-01T00:00:00Z' }, T('2027-01-01T00:00:00Z')).state, 'closed');
  assert.equal(scheduleState({ activeFrom: 'không phải ngày' }, 0).state, 'open');
  assert.equal(scheduleState({}, 0).state, 'open');
});

// ---------- 2. Chuyển tiếp tham số ----------
test('paramMatches', () => {
  assert.equal(paramMatches('prefill_Tên', 'prefill_*'), true);
  assert.equal(paramMatches('prefill_', 'prefill_*'), false);
  assert.equal(paramMatches('utm_source', 'utm_source'), true);
  assert.equal(paramMatches('utm_sourcex', 'utm_source'), false);
});

test('chuyển tiếp prefill/utm sang form, bỏ tham số riêng của trang chờ', () => {
  const search = '?r=gopy&prefill_Ph%C3%B2ng%20ban=Marketing&utm_source=lark&d=3&title=x&secret=1';
  const plan = resolvePlan(example, search);
  const target = new URL(plan.target);
  assert.equal(target.searchParams.get('prefill_Phòng ban'), 'Marketing');
  assert.equal(target.searchParams.get('utm_source'), 'lark');
  assert.equal(target.searchParams.has('secret'), false);
  assert.equal(target.searchParams.has('d'), false);
  assert.equal(target.searchParams.has('title'), false);
  assert.deepEqual(plan.forwarded.sort(), ['prefill_Phòng ban', 'utm_source'].sort());
  assert.equal(plan.href, plan.target);
});

test('route tự giới hạn passParams; không ghi đè tham số có sẵn ở link đích', () => {
  const plan = resolvePlan(example, '?r=cam-on&prefill_a=1&utm_source=x');
  const target = new URL(plan.target);
  assert.equal(target.searchParams.get('prefill_a'), '1');
  assert.equal(target.searchParams.has('utm_source'), false);

  const keep = resolvePlan(real, '?from=hack&prefill_from=x');
  assert.equal(new URL(keep.target).searchParams.get('from'), 'from_copylink');
});

test('forwardParams giới hạn số lượng và độ dài', () => {
  const url = new URL('https://a.larksuite.com/x');
  const params = new URLSearchParams();
  for (let i = 0; i < 50; i++) params.append('utm_' + i, 'v'.repeat(900));
  const done = forwardParams(url, params, ['utm_*']);
  assert.equal(done.length, 20);
  assert.equal(url.searchParams.get('utm_0').length, 500);
  assert.deepEqual(forwardParams(url, params, []), []);
});

test('link chuyển tiếp đi qua AppLink khi openIn=app', () => {
  const plan = resolvePlan(example, '?r=onboarding&utm_source=mail', 'Chrome');
  assert.equal(plan.via, 'app');
  const inner = new URL(new URL(plan.href).searchParams.get('url'));
  assert.equal(inner.searchParams.get('utm_source'), 'mail');
});

// ---------- 3. Xác nhận thủ công ----------
test('autoRedirect: route, mặc định, tham số ?auto=', () => {
  assert.equal(resolvePlan(example, '?r=link-ngoai').autoRedirect, false);
  assert.equal(resolvePlan(example, '?r=gopy').autoRedirect, true);
  assert.equal(resolvePlan(example, '?r=gopy&auto=0').autoRedirect, false);
  assert.equal(resolvePlan(example, '?r=link-ngoai&auto=1').autoRedirect, true);
  assert.equal(parseBool('rác', true), true);
  const url = buildShareUrl('https://x.io/', { to: 'https://a.larksuite.com/docx/1', autoRedirect: false });
  assert.equal(new URL(url).searchParams.get('auto'), '0');
  assert.equal(resolvePlan({ ...real, allowedHosts: ['a.larksuite.com'] }, new URL(url).search).autoRedirect, false);
});

// ---------- 4. Link Hub ----------
test('hubEntries: chỉ route listed, có nhóm và trạng thái', () => {
  const entries = hubEntries(example, T('2027-02-15T00:00:00Z'));
  const ids = entries.map((e) => e.id);
  assert.ok(ids.includes('home'));
  assert.ok(!ids.includes('cam-on'), 'route không listed phải bị ẩn');
  const ws = entries.find((e) => e.id === 'dang-ky-workshop');
  assert.equal(ws.state, 'closed');
  assert.equal(ws.group, 'Sự kiện');
  assert.equal(entries.find((e) => e.id === 'vao-nhom').resource.group, 'chat');
  assert.deepEqual(hubEntries(real), []);
});

test('hubEntries bỏ route trỏ ra ngoài allowlist', () => {
  const cfg = { routes: { bad: { to: 'https://evil.example', listed: true }, ok: { to: 'https://a.larksuite.com/wiki/1', listed: true } } };
  assert.deepEqual(hubEntries(cfg).map((e) => e.id), ['ok']);
});

test('fold: tìm kiếm không dấu', () => {
  assert.equal(fold('Đăng ký Sự kiện'), 'dang ky su kien');
});

// ---------- 5. Kiểm tra config ----------
test('validateConfig: config thật và config mẫu không có lỗi', () => {
  assert.deepEqual(validateConfig(real).errors, []);
  assert.deepEqual(validateConfig(example, T('2027-01-10T00:00:00Z')).errors, []);
});

test('validateConfig bắt các lỗi thường gặp', () => {
  const bad = {
    allowedHosts: ['*.larksuite.com', 'bad host'],
    defaultRoute: 'missing',
    defaults: { delay: 500, loader: 'spinner' },
    routes: {
      'có dấu': { to: 'https://a.larksuite.com/x' },
      http: { to: 'http://a.larksuite.com/x' },
      evil: { to: 'https://evil.example' },
      notime: { to: 'https://a.larksuite.com/y', activeFrom: 'mai', activeUntil: '2027-01-01T00:00:00Z' },
      order: { to: 'https://a.larksuite.com/z', activeFrom: '2027-02-01T00:00:00Z', activeUntil: '2027-01-01T00:00:00Z' },
      noto: { title: 'x' },
      star: { to: 'https://a.larksuite.com/w', passParams: ['*'] },
    },
  };
  const { errors } = validateConfig(bad);
  const has = (s) => assert.ok(errors.some((e) => e.includes(s)), `thiếu lỗi: ${s}\n${errors.join('\n')}`);
  has('bad host');
  has('defaultRoute');
  has('defaults.delay');
  has('defaults.loader');
  has('routes.có dấu');
  has('routes.http.to');
  has('routes.evil.to');
  has('routes.notime.activeFrom');
  has('routes.order');
  has('routes.noto.to');
  has('routes.star.passParams');
});

test('validateConfig cảnh báo route trùng link và hết hạn', () => {
  const cfg = {
    routes: {
      a: { to: 'https://a.larksuite.com/x' },
      b: { to: 'https://a.larksuite.com/x', activeUntil: '2020-01-01' },
    },
  };
  const { warnings, errors } = validateConfig(cfg);
  assert.deepEqual(errors, []);
  assert.ok(warnings.some((w) => w.includes('trùng link')));
  assert.ok(warnings.some((w) => w.includes('hết hạn')));
  assert.ok(warnings.some((w) => w.includes('múi giờ')));
});

// ---------- Sửa sau review ----------
test('buildShareUrl so với defaults của config đang chạy', () => {
  const siteDefaults = { theme: 'auto', delay: 3, lang: 'vi' };
  const url = new URL(buildShareUrl('https://x.io/', { to: 'https://a.larksuite.com/docx/1', theme: 'dark', delay: 5, lang: 'vi' }, siteDefaults));
  assert.equal(url.searchParams.get('theme'), 'dark');
  assert.equal(url.searchParams.get('d'), '5');
  assert.equal(url.searchParams.has('lang'), false);
  const cfg = { defaults: { ...siteDefaults }, allowedHosts: ['a.larksuite.com'] };
  const plan = resolvePlan(cfg, url.search);
  assert.equal(plan.theme, 'dark');
  assert.equal(plan.delay, 5);
});

test('config.json thật chỉ cho tenant của mình, chặn tenant khác qua ?to=', () => {
  const other = resolvePlan(real, '?to=' + encodeURIComponent('https://evil.sg.larksuite.com/share/base/form/x'));
  assert.equal(other.error, 'host_not_allowed');
  assert.deepEqual(validateConfig(real).warnings, []);
});

test('validator cảnh báo khi không khai báo allowQueryTarget mà dùng host rộng', () => {
  const { warnings } = validateConfig({ allowedHosts: ['*.larksuite.com'], routes: {} });
  assert.ok(warnings.some((w) => w.includes('allowQueryTarget')));
});
