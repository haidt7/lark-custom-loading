import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hostMatches,
  checkTarget,
  detectResource,
  buildAppLink,
  detectEnv,
  chooseHref,
  tenantOf,
  suiteOf,
} from '../assets/lark.js';

test('hostMatches: wildcard gồm cả domain gốc, không khớp domain giả mạo', () => {
  assert.equal(hostMatches('acme.sg.larksuite.com', '*.larksuite.com'), true);
  assert.equal(hostMatches('larksuite.com', '*.larksuite.com'), true);
  assert.equal(hostMatches('evil-larksuite.com', '*.larksuite.com'), false);
  assert.equal(hostMatches('larksuite.com.evil.io', '*.larksuite.com'), false);
  assert.equal(hostMatches('acme.larksuite.com', 'acme.larksuite.com'), true);
  assert.equal(hostMatches('x.acme.larksuite.com', 'acme.larksuite.com'), false);
  assert.equal(hostMatches('ACME.LarkSuite.com.', '*.larksuite.com'), true);
});

test('checkTarget: chỉ nhận https, host trong danh sách, không user:pass', () => {
  assert.equal(checkTarget('https://acme.sg.larksuite.com/base/abc').ok, true);
  assert.equal(checkTarget('http://acme.sg.larksuite.com/base/abc').reason, 'insecure_protocol');
  assert.equal(checkTarget('javascript:alert(1)').reason, 'insecure_protocol');
  assert.equal(checkTarget('https://evil.com/x').reason, 'host_not_allowed');
  assert.equal(checkTarget('https://evil.com/x').host, 'evil.com');
  assert.equal(checkTarget('https://user:pw@acme.larksuite.com/').reason, 'credentials_in_url');
  assert.equal(checkTarget('not a url').reason, 'invalid_url');
  assert.equal(checkTarget('').reason, 'invalid_url');
  assert.equal(checkTarget('https://evil.com', ['evil.com']).ok, true);
  assert.equal(checkTarget('https://acme.sg.larksuite.com', ['other.larksuite.com']).ok, false);
});

test('detectResource: nhận diện các loại link Lark', () => {
  const cases = [
    ['https://acme.sg.larksuite.com/share/base/form/shrABC123', 'base_form', 'form', 'shrABC123'],
    ['https://acme.sg.larksuite.com/share/base/dashboard/shrDash', 'base_dashboard', 'base', 'shrDash'],
    ['https://acme.sg.larksuite.com/share/base/view/shrView', 'base_share', 'base', 'shrView'],
    ['https://acme.sg.larksuite.com/base/bascnXYZ?table=tbl1', 'base', 'base', 'bascnXYZ'],
    ['https://upbasevn.sg.larksuite.com/app/ZvxKbl64sa67cJs7ZMnlT8wsgxf?from=from_copylink', 'base_app', 'base', 'ZvxKbl64sa67cJs7ZMnlT8wsgxf'],
    ['https://acme.larksuite.com/docx/DocTok', 'docx', 'doc', 'DocTok'],
    ['https://acme.larksuite.com/docs/OldDoc', 'doc', 'doc', 'OldDoc'],
    ['https://acme.larksuite.com/wiki/WikiTok', 'wiki', 'wiki', 'WikiTok'],
    ['https://acme.larksuite.com/sheets/ShTok', 'sheet', 'sheet', 'ShTok'],
    ['https://acme.larksuite.com/slides/SlTok', 'slides', 'slides', 'SlTok'],
    ['https://acme.larksuite.com/mindnotes/MnTok', 'mindnote', 'doc', 'MnTok'],
    ['https://acme.larksuite.com/file/FTok', 'file', 'file', 'FTok'],
    ['https://acme.larksuite.com/drive/folder/FoTok', 'folder', 'folder', 'FoTok'],
    ['https://acme.larksuite.com/minutes/MiTok', 'minutes', 'minutes', 'MiTok'],
    ['https://acme.larksuite.com/calendar/', 'calendar', 'calendar', null],
    ['https://acme.feishu.cn/approval', 'approval', 'approval', null],
    ['https://applink.larksuite.com/client/chat/chatter/add_by_link?link_token=abc', 'chat_invite', 'chat', 'abc'],
    ['https://applink.larksuite.com/client/web_url/open?url=x', 'applink', 'app', null],
    ['https://acme.larksuite.com/something/else', 'lark_page', 'app', null],
    ['https://example.com/', 'external', 'link', null],
  ];
  for (const [url, type, group, token] of cases) {
    const r = detectResource(url);
    assert.equal(r.type, type, url);
    assert.equal(r.group, group, url);
    assert.equal(r.token, token, url);
  }
  assert.equal(detectResource('nope'), null);
});

test('tenantOf / suiteOf', () => {
  assert.deepEqual(tenantOf('upbasevn.sg.larksuite.com'), { tenant: 'upbasevn', region: 'sg' });
  assert.deepEqual(tenantOf('acme.larksuite.com'), { tenant: 'acme', region: null });
  assert.deepEqual(tenantOf('applink.larksuite.com'), { tenant: null, region: null });
  assert.deepEqual(tenantOf('acme.feishu.cn'), { tenant: 'acme', region: null });
  assert.deepEqual(tenantOf('example.com'), { tenant: null, region: null });
  assert.equal(suiteOf('acme.feishu.cn'), 'feishu');
  assert.equal(suiteOf('acme.larkoffice.com'), 'lark');
  assert.equal(suiteOf('example.com'), null);
});

test('buildAppLink: bọc link web vào AppLink đúng bộ (Lark / Feishu)', () => {
  const lark = buildAppLink('https://acme.sg.larksuite.com/docx/Tok');
  assert.ok(lark.startsWith('https://applink.larksuite.com/client/web_url/open?mode=window&url='));
  assert.equal(new URL(lark).searchParams.get('url'), 'https://acme.sg.larksuite.com/docx/Tok');
  assert.ok(buildAppLink('https://acme.feishu.cn/docx/Tok').startsWith('https://applink.feishu.cn/'));
  const already = 'https://applink.larksuite.com/client/chat/chatter/add_by_link?link_token=abc';
  assert.equal(buildAppLink(already), already);
  assert.equal(buildAppLink('https://example.com/'), null);
});

test('detectEnv: nhận ra app Lark / Feishu và mobile', () => {
  const larkDesktop = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120 Safari/537.36 Lark/7.20.5 LarkLocale/en_US';
  const feishuIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Feishu/7.1.0';
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36';
  assert.deepEqual(detectEnv(larkDesktop), { inLark: true, mobile: false, ios: false, android: false });
  assert.equal(detectEnv(feishuIos).inLark, true);
  assert.equal(detectEnv(feishuIos).ios, true);
  assert.equal(detectEnv(chrome).inLark, false);
  assert.equal(detectEnv('').inLark, false);
});

test('chooseHref: app chỉ dùng khi được yêu cầu và không ở trong Lark', () => {
  const url = 'https://acme.larksuite.com/docx/Tok';
  assert.equal(chooseHref(url, 'auto', { inLark: false }).via, 'web');
  assert.equal(chooseHref(url, 'web', { inLark: false }).via, 'web');
  assert.equal(chooseHref(url, 'app', { inLark: false }).via, 'app');
  assert.equal(chooseHref(url, 'app', { inLark: true }).via, 'web');
  assert.equal(chooseHref('https://example.com/', 'app', { inLark: false }).via, 'web');
});
