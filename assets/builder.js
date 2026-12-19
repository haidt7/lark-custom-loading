// Trang Builder: tạo link chia sẻ, đoạn route cho config.json và xem trước trực tiếp.

import { detectResource, checkTarget, DEFAULT_ALLOWED_HOSTS } from './lark.js';
import { buildShareUrl, cleanText, DEFAULTS } from './core.js';
import { t } from './i18n.js';
import { iconFor } from './icons.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const pageUrl = new URL('index.html', window.location.href).toString();
const ROUTE_RE = /^[a-zA-Z0-9_-]{1,40}$/;

const PRESETS = {
  feedback: {
    title: 'Cảm ơn bạn đã gửi phản hồi!',
    message: 'Phản hồi đã được ghi nhận. Bạn sẽ được chuyển sang trang theo dõi.',
    steps: 'Đã nhận phản hồi\nĐã chuyển tới người phụ trách\nMở trang theo dõi',
    delay: 8,
    loader: 'ring',
  },
  onboarding: {
    title: 'Chào mừng bạn gia nhập team',
    message: 'Tài liệu hướng dẫn sẽ mở trong app Lark.',
    steps: '',
    delay: 5,
    loader: 'orbit',
    openIn: 'app',
  },
  event: {
    title: 'Đăng ký thành công!',
    message: 'Đang mở lịch sự kiện để bạn lưu lại thời gian.',
    steps: 'Đã giữ chỗ\nĐang mở lịch',
    delay: 6,
    loader: 'pulse',
  },
  moved: {
    title: 'Tài liệu đã chuyển sang Lark',
    message: 'Trang cũ không còn cập nhật. Hãy lưu lại link mới.',
    steps: '',
    delay: 10,
    loader: 'bar',
  },
};

let allowedHosts = DEFAULT_ALLOWED_HOSTS;
let siteDefaults = { ...DEFAULTS };
let previewTimer = 0;

async function loadAllowedHosts() {
  try {
    const res = await fetch('config.json', { cache: 'no-store' });
    const cfg = await res.json();
    if (Array.isArray(cfg.allowedHosts) && cfg.allowedHosts.length) allowedHosts = cfg.allowedHosts;
    siteDefaults = { ...DEFAULTS, ...(cfg.defaults || {}) };
    applySiteDefaults();
  } catch {
    /* dùng danh sách mặc định */
  }
}

/** "2026-12-31T17:00" (giờ máy) → ISO-8601 có múi giờ. */
function localToIso(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Đưa defaults của config lên form và báo khi trang không nhận link/câu chữ qua URL. */
function applySiteDefaults() {
  const d = siteDefaults;
  $('f-delay').value = String(Math.min(30, d.delay));
  $('f-loader').value = d.loader;
  $('f-theme').value = d.theme;
  $('f-lang').value = d.lang;
  $('f-open').value = d.openIn;
  $('f-accent').value = /^#[0-9a-f]{6}$/i.test(d.accent) ? d.accent : '#3b82f6';
  $('f-auto').checked = d.autoRedirect !== false;
  const notes = [];
  if (!d.allowQueryTarget) notes.push('Trang đang tắt ?to= (allowQueryTarget: false): link chia sẻ trực tiếp sẽ không chạy, hãy dùng route trong config.json và link ngắn.');
  if (!d.allowQueryText) notes.push('Trang đang tắt câu chữ qua URL (allowQueryText: false): tiêu đề, lời nhắn và các bước chỉ có tác dụng khi lưu thành route.');
  const box = $('site-notes');
  box.hidden = notes.length === 0;
  box.replaceChildren(...notes.map((n) => Object.assign(document.createElement('p'), { textContent: n })));
}

function readForm() {
  const data = Object.fromEntries(new FormData(form).entries());
  return {
    to: (data.to || '').trim(),
    title: data.title || '',
    message: data.message || '',
    steps: (data.steps || '').split('\n').map((s) => s.trim()).filter(Boolean),
    delay: Number(data.delay),
    loader: data.loader,
    theme: data.theme,
    lang: data.lang,
    openIn: data.openIn,
    accent: data.accent,
    route: (data.route || '').trim(),
    autoRedirect: data.autoRedirect === 'on',
    activeFrom: localToIso(data.activeFrom),
    activeUntil: localToIso(data.activeUntil),
    closedTo: (data.closedTo || '').trim(),
    group: cleanText(data.group || '', 40),
  };
}

function renderDetect(opts) {
  const box = $('detect');
  box.className = 'detect';
  box.replaceChildren();
  if (!opts.to) return false;

  const check = checkTarget(opts.to, allowedHosts);
  const res = detectResource(opts.to);
  const icon = document.createElement('span');
  icon.className = 'detect-icon';
  const text = document.createElement('span');

  if (!check.ok) {
    box.classList.add('bad');
    icon.innerHTML = iconFor('link');
    text.textContent = t('vi', 'err.' + check.reason, { host: check.host || '' });
    box.append(icon, text);
    return false;
  }

  box.classList.add('ok');
  icon.innerHTML = iconFor(res.group);
  const where = [res.tenant && `tenant ${res.tenant}`, res.region && `vùng ${res.region}`].filter(Boolean).join(', ');
  text.textContent = `${t('vi', 'type.' + res.type)}${where ? ' · ' + where : ''}${res.token ? ' · token ' + res.token.slice(0, 6) + '…' : ''}`;
  box.append(icon, text);
  return true;
}

function routeJson(opts) {
  const entry = { to: opts.to };
  const title = cleanText(opts.title);
  const message = cleanText(opts.message);
  if (title) entry.title = title;
  if (message) entry.message = message;
  if (opts.steps.length) entry.steps = opts.steps.slice(0, 6);
  const d = siteDefaults;
  if (opts.delay !== d.delay) entry.delay = opts.delay;
  if (opts.loader !== d.loader) entry.loader = opts.loader;
  if (opts.theme !== d.theme) entry.theme = opts.theme;
  if (opts.lang !== d.lang) entry.lang = opts.lang;
  if (opts.openIn !== d.openIn) entry.openIn = opts.openIn;
  if (opts.accent && opts.accent.toLowerCase() !== String(d.accent).toLowerCase()) entry.accent = opts.accent.toLowerCase();
  if (opts.autoRedirect !== (d.autoRedirect !== false)) entry.autoRedirect = opts.autoRedirect;
  if (opts.activeFrom) entry.activeFrom = opts.activeFrom;
  if (opts.activeUntil) entry.activeUntil = opts.activeUntil;
  if (opts.closedTo && checkTarget(opts.closedTo, allowedHosts).ok) entry.closedTo = opts.closedTo;
  if (opts.group) {
    entry.listed = true;
    entry.group = opts.group;
  }
  return entry;
}

function update() {
  const opts = readForm();
  $('o-delay').textContent = String(opts.delay);
  const valid = renderDetect(opts);

  if (!valid) {
    $('out-url').value = '';
    $('out-json').value = '';
    $('out-short').value = '';
    $('out-open').removeAttribute('href');
    return;
  }

  // Link chia sẻ luôn mang ?to=; tên route chỉ dùng cho đoạn config và link ngắn.
  const inline = { ...opts, route: undefined };
  const share = buildShareUrl(pageUrl, inline, siteDefaults);
  $('out-url').value = share;
  $('out-open').href = share;

  const key = ROUTE_RE.test(opts.route) ? opts.route : 'ten-route';
  $('out-json').value = `"${key}": ${JSON.stringify(routeJson(opts), null, 2)}`;
  $('out-short').value = ROUTE_RE.test(opts.route) ? buildShareUrl(pageUrl, { route: opts.route }) : '';

  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    $('preview').src = buildShareUrl(pageUrl, { ...inline, preview: true }, siteDefaults);
  }, 350);
}

function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  $('f-title').value = p.title;
  $('f-msg').value = p.message;
  $('f-steps').value = p.steps;
  $('f-delay').value = String(p.delay);
  $('f-loader').value = p.loader;
  $('f-open').value = p.openIn || 'auto';
  update();
}

function runBatch() {
  const lines = $('f-batch').value.split('\n').map((l) => l.trim()).filter(Boolean);
  const routes = {};
  const problems = [];
  lines.forEach((line, i) => {
    const [name, url, ...rest] = line.split(',').map((s) => s.trim());
    const title = rest.join(',').trim();
    if (!ROUTE_RE.test(name || '')) return problems.push(`Dòng ${i + 1}: tên route "${name || ''}" không hợp lệ`);
    if (routes[name]) return problems.push(`Dòng ${i + 1}: trùng tên route "${name}"`);
    const check = checkTarget(url, allowedHosts);
    if (!check.ok) return problems.push(`Dòng ${i + 1}: ${t('vi', 'err.' + check.reason, { host: check.host || '' })}`);
    routes[name] = { to: check.url.toString(), ...(cleanText(title) ? { title: cleanText(title) } : {}) };
  });

  const count = Object.keys(routes).length;
  const report = $('batch-report');
  report.replaceChildren();
  const head = document.createElement('p');
  head.textContent = `Tạo được ${count}/${lines.length} route.`;
  report.appendChild(head);
  if (problems.length) {
    const ul = document.createElement('ul');
    problems.forEach((p) => {
      const li = document.createElement('li');
      li.textContent = p;
      ul.appendChild(li);
    });
    report.appendChild(ul);
  }
  const out = $('out-batch');
  out.hidden = count === 0;
  const linkList = Object.keys(routes).map((n) => `// ${n}: ${buildShareUrl(pageUrl, { route: n })}`).join('\n');
  out.value = `${JSON.stringify(routes, null, 2)}\n\n${linkList}`;
}

async function copyFrom(id, btn) {
  const el = $(id);
  if (!el.value) return;
  try {
    await navigator.clipboard.writeText(el.value);
  } catch {
    el.select();
    document.execCommand?.('copy');
  }
  const old = btn.textContent;
  btn.textContent = 'Đã sao chép';
  setTimeout(() => (btn.textContent = old), 1500);
}

form.addEventListener('input', update);
form.addEventListener('submit', (e) => e.preventDefault());
$('presets').addEventListener('click', (e) => {
  const name = e.target.closest('[data-preset]')?.dataset.preset;
  if (name) applyPreset(name);
});
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-copy]');
  if (btn) copyFrom(btn.dataset.copy, btn);
});
$('btn-batch').addEventListener('click', runBatch);

// Cho phép mở builder kèm link sẵn: builder.html?to=<link>
const preset = new URLSearchParams(window.location.search).get('to');
if (preset) $('f-to').value = preset;

loadAllowedHosts().then(update);
