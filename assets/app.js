// Điều khiển trang loading: đọc cấu hình, hiển thị, đếm ngược và chuyển hướng.

import { resolvePlan, stepSchedule } from './core.js';
import { pickLang, t, formatDate } from './i18n.js';
import { iconFor, ICONS } from './icons.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

async function loadConfig() {
  try {
    // ?demo=1 dùng config mẫu (để các thẻ trên Link Hub demo bấm được).
    const file = new URLSearchParams(window.location.search).get('demo') === '1' ? 'config.example.json' : 'config.json';
    const res = await fetch(file, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    return { config: await res.json(), failed: false };
  } catch {
    // Không có config vẫn chạy được với ?to=<link Lark>.
    return { config: {}, failed: true };
  }
}

function applyLook(plan) {
  const root = document.documentElement;
  const theme =
    plan.theme === 'auto'
      ? window.matchMedia?.('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : plan.theme;
  root.dataset.theme = theme;
  root.dataset.loader = plan.loader;
  root.style.setProperty('--accent', plan.accent);
}

function setText(el, text) {
  if (el) el.textContent = text ?? '';
}

function renderBrand(brand) {
  const box = $('brand');
  if (!brand || (!brand.name && !brand.logo)) return;
  box.hidden = false;
  if (brand.logo && /^(https:\/\/|\.?\/|assets\/)/.test(brand.logo)) {
    const img = document.createElement('img');
    img.src = brand.logo;
    img.alt = brand.name || '';
    img.className = 'brand-logo';
    box.appendChild(img);
  }
  if (brand.name) {
    const span = document.createElement('span');
    span.textContent = brand.name;
    box.appendChild(span);
  }
}

function renderError(code, extra, lang) {
  document.documentElement.dataset.state = 'error';
  $('status-icon').innerHTML = ICONS.alert;
  setText($('title'), t(lang, 'err.title'));
  const date = extra.date ? formatDate(extra.date, lang) : '';
  setText($('message'), t(lang, 'err.' + code, { route: extra.routeId || '', host: extra.host || '', date }));
  setText($('countdown'), t(lang, 'err.help'));
  $('actions').hidden = true;
  $('progress').hidden = true;
  document.title = t(lang, 'err.title');
}

function renderSteps(plan, lang) {
  const list = $('steps');
  if (!plan.steps.length) return [];
  list.hidden = false;
  return plan.steps.map((label) => {
    const li = document.createElement('li');
    li.className = 'step';
    li.innerHTML = `<span class="step-dot">${ICONS.check}</span>`;
    const span = document.createElement('span');
    span.textContent = label;
    li.appendChild(span);
    list.appendChild(li);
    return li;
  });
}

function startCountdown(plan, lang, stepEls) {
  const total = plan.delay;
  const schedule = stepSchedule(stepEls.length, total);
  const bar = $('progress-fill');
  const ring = $('ring-fill');
  const countdown = $('countdown');
  const circumference = 2 * Math.PI * 52;
  if (ring) ring.style.strokeDasharray = String(circumference);

  let elapsed = 0;
  let last = performance.now();
  let paused = false;
  let cancelled = false;
  let done = false;
  let frame = 0;

  const go = (href) => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    setText(countdown, t(lang, 'countdown.now'));
    if (plan.preview) {
      // Xem trước: chạy lại vòng lặp thay vì chuyển hướng.
      setTimeout(() => {
        done = false;
        elapsed = 0;
        stepEls.forEach((el) => el.classList.remove('done'));
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }, 1200);
      return;
    }
    // replace(): bấm Back không bị quay lại trang chờ rồi lại bị đẩy đi.
    window.location.replace(href);
  };

  const paint = () => {
    const ratio = total > 0 ? Math.min(1, elapsed / total) : 1;
    if (bar) bar.style.transform = `scaleX(${ratio})`;
    if (ring) ring.style.strokeDashoffset = String(circumference * (1 - ratio));
    stepEls.forEach((el, i) => el.classList.toggle('done', elapsed >= schedule[i]));
    if (cancelled) return;
    if (paused) setText(countdown, t(lang, 'countdown.paused'));
    else setText(countdown, t(lang, 'countdown', { s: Math.max(0, Math.ceil(total - elapsed)) }));
  };

  const tick = (now) => {
    const dt = (now - last) / 1000;
    last = now;
    if (!paused && !cancelled) elapsed += dt;
    paint();
    if (!cancelled && elapsed >= total) return go(plan.href);
    frame = requestAnimationFrame(tick);
  };

  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    last = performance.now();
  });

  const cancelBtn = $('btn-cancel');
  const toggleCancel = () => {
    cancelled = !cancelled;
    document.documentElement.dataset.state = cancelled ? 'cancelled' : 'running';
    setText(cancelBtn.querySelector('span'), t(lang, cancelled ? 'btn.resume' : 'btn.cancel'));
    if (cancelled) setText(countdown, t(lang, 'cancelled'));
    last = performance.now();
  };
  cancelBtn.addEventListener('click', toggleCancel);
  $('btn-go').addEventListener('click', (e) => {
    e.preventDefault();
    go(plan.href);
  });

  document.addEventListener('keydown', (e) => {
    // Enter trên nút/link đã có hành vi riêng, không chặn lại.
    if (e.target.closest?.('a, button')) return;
    if (e.key === 'Enter' && !e.isComposing) go(plan.href);
    if (e.key === 'Escape' && plan.autoRedirect) toggleCancel();
  });

  if (!plan.autoRedirect) {
    // Chế độ xác nhận thủ công: không đếm ngược, người xem tự bấm mở.
    document.documentElement.dataset.state = 'manual';
    cancelBtn.hidden = true;
    $('progress').hidden = true;
    stepEls.forEach((el) => el.classList.add('done'));
    setText(countdown, t(lang, 'countdown.manual'));
    return;
  }
  if (total === 0) return go(plan.href);
  frame = requestAnimationFrame(tick);
}

function wireCopy(plan, lang) {
  const btn = $('btn-copy');
  if (!navigator.clipboard) {
    btn.hidden = true;
    return;
  }
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(plan.target);
      setText(btn.querySelector('span'), t(lang, 'btn.copied'));
      setTimeout(() => setText(btn.querySelector('span'), t(lang, 'btn.copy')), 1800);
    } catch {
      /* trình duyệt chặn clipboard: bỏ qua */
    }
  });
}

function render(plan, lang) {
  const res = plan.resource;
  const typeLabel = t(lang, 'type.' + res.type);
  const verb = t(lang, 'verb.' + res.group);

  $('status-icon').innerHTML = iconFor(res.group);
  setText($('chip-label'), typeLabel);
  if (plan.showSource) {
    const where = [res.tenant, res.region].filter(Boolean).join(' · ') || res.host;
    setText($('chip-host'), where);
  }
  setText($('title'), plan.title || verb);
  setText($('message'), plan.message || t(lang, 'msg.default'));
  document.title = plan.title || verb;

  const go = $('btn-go');
  go.href = plan.href;
  setText(go.querySelector('span'), t(lang, 'btn.go'));

  const app = $('btn-app');
  if (plan.appHref && plan.via !== 'app') {
    app.hidden = false;
    app.href = plan.appHref;
    setText(app.querySelector('span'), t(lang, 'btn.app'));
  }

  setText($('btn-cancel').querySelector('span'), t(lang, 'btn.cancel'));
  setText($('btn-copy').querySelector('span'), t(lang, 'btn.copy'));
  setText($('hint'), t(lang, 'hint.keys'));

  if (plan.activeUntil) {
    $('until').hidden = false;
    setText($('until'), t(lang, 'until', { date: formatDate(plan.activeUntil, lang) }));
  }
  if (plan.env.inLark) {
    $('env').hidden = false;
    setText($('env'), t(lang, 'env.inLark'));
  }
  if (plan.preview) {
    $('preview-badge').hidden = false;
    setText($('preview-badge'), t(lang, 'preview'));
  }

  wireCopy(plan, lang);
  const steps = renderSteps(plan, lang);
  document.documentElement.dataset.state = 'running';
  startCountdown(plan, lang, steps);
}

async function main() {
  const { config, failed } = await loadConfig();
  const plan = resolvePlan(config, window.location.search, navigator.userAgent);
  const queryLang = new URLSearchParams(window.location.search).get('lang');
  const lang = pickLang(plan.lang || queryLang || config.defaults?.lang, navigator.languages);
  document.documentElement.lang = lang;

  if (!plan.ok) {
    applyLook({ theme: config.defaults?.theme || 'dark', loader: 'orbit', accent: config.defaults?.accent || '#3b82f6' });
    const code = failed && plan.error === 'no_target' ? 'config' : plan.error;
    renderError(code, plan, lang);
    return;
  }

  applyLook(plan);
  renderBrand(plan.brand);
  if (reducedMotion) document.documentElement.dataset.motion = 'reduced';
  render(plan, lang);
}

main();
