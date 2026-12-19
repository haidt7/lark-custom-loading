// Gộp cấu hình + tham số URL + môi trường thành một "kế hoạch" chuyển hướng.
// Hàm thuần, không đụng DOM, để test được bằng Node.

import { DEFAULT_ALLOWED_HOSTS, checkTarget, detectResource, detectEnv, chooseHref, buildAppLink } from './lark.js';

export const LOADERS = ['orbit', 'ring', 'bar', 'dots', 'pulse'];
export const THEMES = ['dark', 'light', 'auto'];
export const OPEN_MODES = ['auto', 'web', 'app'];

export const DEFAULTS = {
  delay: 5,
  loader: 'orbit',
  theme: 'dark',
  lang: 'auto',
  openIn: 'auto',
  accent: '#3b82f6',
  allowQueryTarget: true,
  allowQueryText: true,
  showSource: true,
  autoRedirect: true,
  passParams: ['prefill_*', 'utm_*'],
};

// Tham số do chính trang chờ dùng, không bao giờ chuyển tiếp sang link đích.
export const RESERVED_PARAMS = new Set([
  'r', 'to', 'd', 'loader', 'theme', 'lang', 'open', 'accent', 'title', 'msg', 'steps', 'preview', 'auto',
]);
export const MAX_FORWARDED = 20;

/** Đọc boolean từ "1"/"0"/"true"/"false" hoặc boolean thật. */
export function parseBool(value, fallback) {
  if (typeof value === 'boolean') return value;
  if (value === '1' || value === 'true') return true;
  if (value === '0' || value === 'false') return false;
  return fallback;
}

/** "prefill_*" khớp "prefill_Tên"; "utm_source" khớp đúng tên. */
export function paramMatches(name, pattern) {
  if (typeof pattern !== 'string' || !pattern) return false;
  if (pattern.endsWith('*')) return name.startsWith(pattern.slice(0, -1)) && name.length > pattern.length - 1;
  return name === pattern;
}

/**
 * Chép các tham số khớp mẫu từ URL trang chờ sang URL đích (sửa trực tiếp targetUrl).
 * Không ghi đè tham số đích đã có. Trả về danh sách tên đã chuyển.
 */
export function forwardParams(targetUrl, params, patterns) {
  if (!Array.isArray(patterns) || !patterns.length) return [];
  const done = [];
  for (const [name, value] of params) {
    if (done.length >= MAX_FORWARDED) break;
    if (RESERVED_PARAMS.has(name)) continue;
    if (!patterns.some((p) => paramMatches(name, p))) continue;
    if (targetUrl.searchParams.has(name)) continue;
    targetUrl.searchParams.append(name, value.slice(0, 500));
    done.push(name);
  }
  return done;
}

/** Đọc thời điểm ISO-8601; trả về số ms hoặc null. */
export function parseTime(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** Trạng thái hẹn giờ của route: open | not_open | closed. */
export function scheduleState(route, now = Date.now()) {
  const from = parseTime(route?.activeFrom);
  const until = parseTime(route?.activeUntil);
  if (from !== null && now < from) return { state: 'not_open', at: from };
  if (until !== null && now >= until) return { state: 'closed', at: until };
  return { state: 'open', until };
}

export const MAX_DELAY = 120;
export const MAX_TEXT = 160;
export const MAX_STEPS = 6;

export function clampDelay(value, fallback = DEFAULTS.delay) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_DELAY, Math.max(0, Math.round(n)));
}

export function cleanText(value, max = MAX_TEXT) {
  if (typeof value !== 'string') return null;
  const s = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

export function cleanAccent(value, fallback = DEFAULTS.accent) {
  if (typeof value !== 'string') return fallback;
  const v = value.trim().replace(/^%23/, '#');
  const hex = v.startsWith('#') ? v : '#' + v;
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex) ? hex.toLowerCase() : fallback;
}

function oneOf(value, list, fallback) {
  return list.includes(value) ? value : fallback;
}

function cleanSteps(steps) {
  if (!Array.isArray(steps)) return [];
  return steps.map((s) => cleanText(String(s), 80)).filter(Boolean).slice(0, MAX_STEPS);
}

/**
 * @param {object} config  nội dung config.json
 * @param {string} search  location.search (có hoặc không có "?")
 * @param {string} ua      navigator.userAgent
 * @returns {{ok: true, ...} | {ok: false, error: string, ...}}
 */
export function resolvePlan(config = {}, search = '', ua = '', now = Date.now()) {
  const params = new URLSearchParams(search);
  const defaults = { ...DEFAULTS, ...(config.defaults || {}) };
  const allowed = Array.isArray(config.allowedHosts) && config.allowedHosts.length ? config.allowedHosts : DEFAULT_ALLOWED_HOSTS;
  const routes = config.routes && typeof config.routes === 'object' ? config.routes : {};
  const preview = params.get('preview') === '1';

  // 1) Xác định link đích: ?r=<mã> → ?to=<link> → defaultRoute.
  let routeId = params.get('r');
  let route = null;
  let target = null;
  let source = null;

  if (routeId) {
    route = Object.prototype.hasOwnProperty.call(routes, routeId) ? routes[routeId] : null;
    if (!route) return { ok: false, error: 'route_not_found', routeId, preview };
    target = route.to;
    source = 'route';
  } else if (params.get('to')) {
    if (!defaults.allowQueryTarget) return { ok: false, error: 'query_target_disabled', preview };
    target = params.get('to');
    source = 'query';
  } else if (config.defaultRoute && Object.prototype.hasOwnProperty.call(routes, config.defaultRoute)) {
    routeId = config.defaultRoute;
    route = routes[routeId];
    target = route.to;
    source = 'default';
  } else {
    return { ok: false, error: 'no_target', preview };
  }

  // 2) Hẹn giờ: route chỉ mở trong khoảng activeFrom → activeUntil.
  const r = route || {};
  let closed = false;
  const window_ = scheduleState(r, now);
  if (window_.state === 'not_open') {
    return { ok: false, error: 'not_open_yet', date: window_.at, routeId, preview };
  }
  if (window_.state === 'closed') {
    if (!r.closedTo) return { ok: false, error: 'closed', date: window_.at, routeId, preview };
    target = r.closedTo;
    closed = true;
  }

  const check = checkTarget(target, allowed);
  if (!check.ok) return { ok: false, error: check.reason, host: check.host, routeId, preview };

  // 3) Chuyển tiếp tham số điền sẵn / UTM sang link đích.
  const passPatterns = Array.isArray(r.passParams) ? r.passParams : defaults.passParams;
  const forwarded = forwardParams(check.url, params, passPatterns);

  // 4) Gộp tuỳ chọn: mặc định → route → tham số URL.
  const q = (k) => params.get(k);
  const queryText = defaults.allowQueryText;

  const opts = {
    delay: clampDelay(q('d') ?? r.delay, clampDelay(defaults.delay)),
    loader: oneOf(q('loader') || r.loader, LOADERS, oneOf(defaults.loader, LOADERS, DEFAULTS.loader)),
    theme: oneOf(q('theme') || r.theme, THEMES, oneOf(defaults.theme, THEMES, DEFAULTS.theme)),
    lang: q('lang') || r.lang || defaults.lang,
    openIn: oneOf(q('open') || r.openIn, OPEN_MODES, oneOf(defaults.openIn, OPEN_MODES, DEFAULTS.openIn)),
    accent: cleanAccent(q('accent') || r.accent, cleanAccent(defaults.accent)),
    title: closed
      ? cleanText(r.closedTitle) || null
      : (queryText && cleanText(q('title'))) || cleanText(r.title) || null,
    message: closed
      ? cleanText(r.closedMessage) || null
      : (queryText && cleanText(q('msg'))) || cleanText(r.message) || null,
    steps: closed ? [] : cleanSteps(queryText && q('steps') ? q('steps').split('|') : r.steps),
    showSource: r.showSource ?? defaults.showSource,
    autoRedirect: parseBool(q('auto'), parseBool(r.autoRedirect, parseBool(defaults.autoRedirect, true))),
  };

  const env = detectEnv(ua);
  const finalUrl = check.url.toString();
  const resource = detectResource(finalUrl);
  const { href, via } = chooseHref(finalUrl, opts.openIn, env);
  const appHref = env.inLark ? null : buildAppLink(finalUrl);

  return {
    ok: true,
    preview,
    routeId,
    source,
    closed,
    forwarded,
    activeUntil: closed ? null : window_.until,
    target: finalUrl,
    href,
    via,
    appHref,
    resource,
    env,
    brand: config.brand || null,
    ...opts,
  };
}

/** Dựng URL chia sẻ cho trang loading (dùng trong Builder). */
export function buildShareUrl(baseUrl, options = {}, defaults = DEFAULTS) {
  // So với defaults của config đang chạy (không phải mặc định gốc), để link mở đúng cài đặt đã chọn.
  const base = { ...DEFAULTS, ...defaults };
  const url = new URL(baseUrl);
  url.search = '';
  url.hash = '';
  const set = (k, v) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  };
  if (options.route) set('r', options.route);
  else set('to', options.to);
  if (options.delay !== undefined && options.delay !== base.delay) set('d', options.delay);
  if (options.loader && options.loader !== base.loader) set('loader', options.loader);
  if (options.theme && options.theme !== base.theme) set('theme', options.theme);
  if (options.lang && options.lang !== base.lang) set('lang', options.lang);
  if (options.openIn && options.openIn !== base.openIn) set('open', options.openIn);
  if (options.accent && cleanAccent(options.accent) !== cleanAccent(base.accent)) set('accent', cleanAccent(options.accent).slice(1));
  set('title', cleanText(options.title || ''));
  set('msg', cleanText(options.message || ''));
  const steps = cleanSteps(options.steps || []);
  if (steps.length) set('steps', steps.join('|'));
  if (options.autoRedirect !== undefined && options.autoRedirect !== base.autoRedirect) set('auto', options.autoRedirect ? '1' : '0');
  if (options.preview) set('preview', '1');
  return url.toString();
}

/** Thời điểm (giây) mà bước thứ i được đánh dấu xong, chia đều trong khoảng chờ. */
export function stepSchedule(count, delay) {
  if (!count) return [];
  const total = Math.max(delay, 0.6 * count);
  return Array.from({ length: count }, (_, i) => +(((i + 1) / (count + 1)) * total).toFixed(2));
}
