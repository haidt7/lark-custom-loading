import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolvePlan, buildShareUrl, clampDelay, cleanText, cleanAccent, stepSchedule } from '../assets/core.js';
import { pickLang, t, MESSAGES } from '../assets/i18n.js';

const realConfig = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const exampleConfig = JSON.parse(readFileSync(new URL('../config.example.json', import.meta.url), 'utf8'));
// Config thật nhưng allowlist rộng, để thử ?to= với tenant mẫu.
const openConfig = { ...realConfig, allowedHosts: ['*.larksuite.com', '*.feishu.cn'] };
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36';
const LARK = 'Mozilla/5.0 Chrome/120 Lark/7.20.5';

test('tương thích ngược: không tham số → về Base app cũ sau 10 giây', () => {
  const plan = resolvePlan(realConfig, '', CHROME);
  assert.equal(plan.ok, true);
  assert.equal(plan.href, 'https://upbasevn.sg.larksuite.com/app/ZvxKbl64sa67cJs7ZMnlT8wsgxf?from=from_copylink');
  assert.equal(plan.delay, 10);
  assert.equal(plan.title, 'We are Processing your feedback...');
  assert.equal(plan.source, 'default');
  assert.equal(plan.resource.type, 'base_app');
});

test('noscript fallback trong index.html khớp với route mặc định', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const href = realConfig.routes[realConfig.defaultRoute].to;
  assert.ok(html.includes(`url=${href}`), 'meta refresh phải trỏ tới route mặc định');
  assert.ok(html.includes(`FALLBACK_URL = '${href}'`), 'script dự phòng phải trỏ tới route mặc định');
});

test('route theo ?r=', () => {
  const plan = resolvePlan(exampleConfig, '?r=gopy', CHROME);
  assert.equal(plan.ok, true);
  assert.equal(plan.resource.type, 'base_form');
  assert.equal(plan.loader, 'ring');
  assert.equal(plan.delay, 4);
  assert.equal(plan.routeId, 'gopy');
});

test('route không tồn tại và tên route kiểu prototype', () => {
  assert.equal(resolvePlan(exampleConfig, '?r=khongco').error, 'route_not_found');
  assert.equal(resolvePlan(exampleConfig, '?r=__proto__').error, 'route_not_found');
  assert.equal(resolvePlan(exampleConfig, '?r=constructor').error, 'route_not_found');
});

test('?to= bị chặn khi allowQueryTarget=false', () => {
  const plan = resolvePlan(exampleConfig, '?to=' + encodeURIComponent('https://acme.sg.larksuite.com/docx/x'));
  assert.equal(plan.error, 'query_target_disabled');
});

test('?to= chặn open redirect sang domain lạ', () => {
  const plan = resolvePlan(realConfig, '?to=' + encodeURIComponent('https://evil.example/phish'));
  assert.equal(plan.ok, false);
  assert.equal(plan.error, 'host_not_allowed');
  assert.equal(plan.host, 'evil.example');
  assert.equal(resolvePlan(realConfig, '?to=javascript:alert(1)').error, 'insecure_protocol');
  assert.equal(resolvePlan(realConfig, '?to=' + encodeURIComponent('//evil.example')).error, 'invalid_url');
});

test('?to= hợp lệ + tuỳ chọn qua URL', () => {
  const to = 'https://acme.sg.larksuite.com/wiki/W1';
  const plan = resolvePlan(openConfig, `?to=${encodeURIComponent(to)}&d=3&loader=dots&theme=light&lang=zh&accent=10b981&title=Xin%20ch%C3%A0o&steps=A|B|C`, CHROME);
  assert.equal(plan.ok, true);
  assert.equal(plan.target, to);
  assert.equal(plan.delay, 3);
  assert.equal(plan.loader, 'dots');
  assert.equal(plan.theme, 'light');
  assert.equal(plan.lang, 'zh');
  assert.equal(plan.accent, '#10b981');
  assert.equal(plan.title, 'Xin chào');
  assert.deepEqual(plan.steps, ['A', 'B', 'C']);
  assert.equal(plan.source, 'query');
});

test('giá trị rác trong URL rơi về mặc định', () => {
  const to = encodeURIComponent('https://acme.larksuite.com/docx/x');
  const plan = resolvePlan(openConfig, `?to=${to}&d=abc&loader=<script>&theme=neon&open=hack&accent=red`, CHROME);
  assert.equal(plan.delay, 5);
  assert.equal(plan.loader, 'orbit');
  assert.equal(plan.theme, 'dark');
  assert.equal(plan.openIn, 'auto');
  assert.equal(plan.accent, '#3b82f6');
  assert.equal(resolvePlan(openConfig, `?to=${to}&d=9999`).delay, 120);
  assert.equal(resolvePlan(openConfig, `?to=${to}&d=-5`).delay, 0);
});

test('allowQueryText=false bỏ qua câu chữ từ URL', () => {
  const cfg = { ...exampleConfig, defaults: { ...exampleConfig.defaults, allowQueryText: false } };
  const plan = resolvePlan(cfg, '?r=gopy&title=Fake%20login&msg=Nhap%20mat%20khau');
  assert.equal(plan.title, 'Gửi góp ý cho team');
  assert.notEqual(plan.message, 'Nhap mat khau');
});

test('openIn=app: dùng AppLink ngoài Lark, dùng link web khi đã ở trong Lark', () => {
  const outside = resolvePlan(exampleConfig, '?r=onboarding', CHROME);
  assert.equal(outside.via, 'app');
  assert.ok(outside.href.startsWith('https://applink.larksuite.com/'));
  const inside = resolvePlan(exampleConfig, '?r=onboarding', LARK);
  assert.equal(inside.via, 'web');
  assert.equal(inside.appHref, null);
  assert.equal(inside.env.inLark, true);
});

test('không có config và không có link', () => {
  assert.equal(resolvePlan({}, '').error, 'no_target');
  assert.equal(resolvePlan({}, '?to=' + encodeURIComponent('https://a.larksuite.com/docx/x')).ok, true);
});

test('buildShareUrl ↔ resolvePlan khứ hồi', () => {
  const opts = {
    to: 'https://acme.sg.larksuite.com/share/base/form/shr1',
    title: 'Cảm ơn',
    message: 'Đã nhận',
    steps: ['Một', 'Hai'],
    delay: 7,
    loader: 'ring',
    theme: 'auto',
    lang: 'vi',
    openIn: 'web',
    accent: '#ff0066',
  };
  const url = buildShareUrl('https://x.github.io/lark-custom-loading/index.html', opts);
  const plan = resolvePlan(openConfig, new URL(url).search, CHROME);
  assert.equal(plan.ok, true);
  assert.equal(plan.target, opts.to);
  assert.equal(plan.title, opts.title);
  assert.equal(plan.message, opts.message);
  assert.deepEqual(plan.steps, opts.steps);
  assert.equal(plan.delay, 7);
  assert.equal(plan.loader, 'ring');
  assert.equal(plan.theme, 'auto');
  assert.equal(plan.openIn, 'web');
  assert.equal(plan.accent, '#ff0066');
  // Giá trị mặc định không bị ghi vào URL cho gọn.
  const short = buildShareUrl('https://x.github.io/a/', { to: opts.to, delay: 5, loader: 'orbit' });
  assert.equal(new URL(short).searchParams.has('d'), false);
  assert.equal(new URL(short).searchParams.has('loader'), false);
  assert.equal(buildShareUrl('https://x.github.io/a/', { route: 'gopy', to: 'ignored' }), 'https://x.github.io/a/?r=gopy');
});

test('hàm làm sạch', () => {
  assert.equal(clampDelay('7.6'), 8);
  assert.equal(clampDelay(null, 3), 3);
  assert.equal(cleanText('  a\n\tb  '), 'a b');
  assert.equal(cleanText(''), null);
  assert.equal(cleanText('x'.repeat(300)).length, 160);
  assert.equal(cleanAccent('#ABC'), '#abc');
  assert.equal(cleanAccent('%2310b981'), '#10b981');
  assert.equal(cleanAccent('url(x)'), '#3b82f6');
});

test('stepSchedule chia đều trong thời gian chờ', () => {
  assert.deepEqual(stepSchedule(0, 5), []);
  assert.deepEqual(stepSchedule(3, 8), [2, 4, 6]);
  const quick = stepSchedule(3, 0);
  assert.ok(quick.every((s, i, a) => i === 0 || s > a[i - 1]));
});

test('i18n: chọn ngôn ngữ và đủ khoá ở mọi ngôn ngữ', () => {
  assert.equal(pickLang('en', ['vi-VN']), 'en');
  assert.equal(pickLang('auto', ['zh-CN', 'en']), 'zh');
  assert.equal(pickLang('auto', ['fr-FR']), 'vi');
  assert.equal(t('vi', 'countdown', { s: 3 }), 'Tự động mở sau 3 giây');
  const keys = Object.keys(MESSAGES.vi);
  for (const lang of Object.keys(MESSAGES)) {
    assert.deepEqual(Object.keys(MESSAGES[lang]).sort(), [...keys].sort(), `thiếu khoá ở ${lang}`);
  }
});

test('config mẫu chỉ trỏ tới host được phép', () => {
  for (const cfg of [realConfig, exampleConfig]) {
    for (const id of Object.keys(cfg.routes)) {
      const plan = resolvePlan(cfg, `?r=${id}`, '', Date.parse('2027-01-10T00:00:00Z'));
      assert.equal(plan.ok, true, `route ${id}: ${plan.error}`);
    }
  }
});
