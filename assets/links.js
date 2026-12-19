// Link Hub: liệt kê các route có "listed": true trong config.json, chia theo nhóm, có ô tìm kiếm.

import { checkTarget, detectResource, DEFAULT_ALLOWED_HOSTS } from './lark.js';
import { scheduleState, cleanText, cleanAccent } from './core.js';
import { pickLang, t, formatDate } from './i18n.js';
import { iconFor } from './icons.js';

const $ = (id) => document.getElementById(id);

/** Chuẩn hoá chuỗi để tìm kiếm không dấu (tiếng Việt). */
export function fold(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Lấy danh sách mục hiển thị từ config (hàm thuần, test được). */
export function hubEntries(config, now = Date.now()) {
  const hosts = Array.isArray(config.allowedHosts) && config.allowedHosts.length ? config.allowedHosts : DEFAULT_ALLOWED_HOSTS;
  return Object.entries(config.routes || {})
    .filter(([, r]) => r && r.listed === true)
    .map(([id, r]) => {
      const check = checkTarget(r.to, hosts);
      if (!check.ok) return null;
      const sched = scheduleState(r, now);
      return {
        id,
        title: cleanText(r.title) || id,
        description: cleanText(r.description || r.message || '') || '',
        group: cleanText(r.group || '', 40) || null,
        resource: detectResource(check.url.toString()),
        state: sched.state,
        at: sched.at ?? sched.until ?? null,
        hasClosedTo: Boolean(r.closedTo),
      };
    })
    .filter(Boolean);
}

function render(entries, lang, query, demo = false) {
  const groups = $('groups');
  groups.replaceChildren();
  const q = fold(query.trim());
  const shown = entries.filter((e) => {
    if (!q) return true;
    const hay = fold([e.title, e.description, e.group, e.id, t(lang, 'type.' + e.resource.type)].join(' '));
    return q.split(/\s+/).every((w) => hay.includes(w));
  });

  const byGroup = new Map();
  for (const e of shown) {
    const g = e.group || t(lang, 'hub.other');
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(e);
  }

  for (const [name, items] of byGroup) {
    const section = document.createElement('section');
    section.className = 'hub-group';
    const h2 = document.createElement('h2');
    h2.textContent = name;
    const list = document.createElement('div');
    list.className = 'hub-list';
    for (const e of items) list.appendChild(card(e, lang, demo));
    section.append(h2, list);
    groups.appendChild(section);
  }

  $('count').textContent = t(lang, 'hub.count', { n: shown.length });
  $('empty').hidden = shown.length > 0;
  $('empty').textContent = t(lang, 'hub.empty');
}

function card(e, lang, demo) {
  const a = document.createElement('a');
  a.className = 'hub-card';
  a.href = `index.html?r=${encodeURIComponent(e.id)}${demo ? '&demo=1' : ''}`;
  const closed = e.state === 'closed' && !e.hasClosedTo;
  if (closed || e.state === 'not_open') a.classList.add('muted');

  const icon = document.createElement('span');
  icon.className = 'hub-icon';
  icon.innerHTML = iconFor(e.resource.group);

  const body = document.createElement('span');
  body.className = 'hub-body';
  const title = document.createElement('strong');
  title.textContent = e.title;
  const meta = document.createElement('span');
  meta.className = 'hub-meta';
  meta.textContent = t(lang, 'type.' + e.resource.type);
  body.append(title, meta);
  if (e.description) {
    const desc = document.createElement('span');
    desc.className = 'hub-desc';
    desc.textContent = e.description;
    body.appendChild(desc);
  }

  a.append(icon, body);
  if (closed || e.state === 'not_open') {
    const badge = document.createElement('span');
    badge.className = 'hub-badge';
    badge.textContent = t(lang, closed ? 'hub.closed' : 'hub.soon');
    if (e.at) badge.title = formatDate(e.at, lang);
    a.appendChild(badge);
  }
  return a;
}

async function main() {
  let config = {};
  const demo = new URLSearchParams(location.search).get('demo') === '1';
  try {
    // ?demo=1 đọc config mẫu để xem thử giao diện.
    const file = demo ? 'config.example.json' : 'config.json';
    const res = await fetch(file, { cache: 'no-store' });
    config = await res.json();
  } catch {
    /* không có config: hub rỗng */
  }
  const lang = pickLang(new URLSearchParams(location.search).get('lang') || config.defaults?.lang, navigator.languages);
  document.documentElement.lang = lang;
  const theme = config.defaults?.theme === 'light' ? 'light' : config.defaults?.theme === 'auto' && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty('--accent', cleanAccent(config.defaults?.accent));

  if (config.brand?.name) {
    $('brand').hidden = false;
    $('brand').textContent = config.brand.name;
  }
  $('hub-title').textContent = t(lang, 'hub.title');
  $('hub-subtitle').textContent = t(lang, 'hub.subtitle');
  document.title = [t(lang, 'hub.title'), config.brand?.name].filter(Boolean).join(' · ');

  const search = $('search');
  search.placeholder = t(lang, 'hub.search');
  search.value = new URLSearchParams(location.search).get('q') || '';
  const entries = hubEntries(config);
  const draw = () => render(entries, lang, search.value, demo);
  search.addEventListener('input', draw);
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== search) {
      e.preventDefault();
      search.focus();
    }
  });
  draw();
}

if (typeof document !== 'undefined') main();
