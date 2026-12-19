// Kiểm tra config.json: dùng chung cho CLI (scripts/validate-config.mjs) và test.

import { checkTarget, hostMatches, DEFAULT_ALLOWED_HOSTS } from './lark.js';
import { LOADERS, THEMES, OPEN_MODES, MAX_DELAY, MAX_TEXT, MAX_STEPS, parseTime } from './core.js';

const ROUTE_RE = /^[a-zA-Z0-9_-]{1,40}$/;
const HOST_RE = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const LANGS = ['auto', 'vi', 'en', 'zh'];
const OPTION_KEYS = ['delay', 'loader', 'theme', 'lang', 'openIn', 'accent', 'autoRedirect', 'passParams', 'showSource'];
const ROUTE_KEYS = new Set([
  ...OPTION_KEYS,
  'to', 'title', 'message', 'steps', 'activeFrom', 'activeUntil', 'closedTo', 'closedTitle', 'closedMessage',
  'listed', 'group', 'description',
]);
const DEFAULT_KEYS = new Set([...OPTION_KEYS, 'allowQueryTarget', 'allowQueryText']);
const TOP_KEYS = new Set(['$schema', 'brand', 'defaults', 'allowedHosts', 'defaultRoute', 'routes']);

/**
 * @returns {{errors: string[], warnings: string[], stats: {routes: number, listed: number, scheduled: number}}}
 */
export function validateConfig(config, now = Date.now()) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);

  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return { errors: ['Config phải là một object JSON.'], warnings, stats: { routes: 0, listed: 0, scheduled: 0 } };
  }

  for (const k of Object.keys(config)) if (!TOP_KEYS.has(k)) warn(`Khoá lạ ở cấp gốc: "${k}" (sẽ bị bỏ qua).`);

  // allowedHosts
  let hosts = DEFAULT_ALLOWED_HOSTS;
  if (config.allowedHosts !== undefined) {
    if (!Array.isArray(config.allowedHosts) || !config.allowedHosts.length) {
      err('allowedHosts phải là mảng không rỗng.');
    } else {
      hosts = config.allowedHosts;
      for (const h of hosts) {
        if (typeof h !== 'string' || !HOST_RE.test(h)) err(`allowedHosts: "${h}" không đúng dạng host hoặc *.domain.`);
        else if (h === '*.com' || h.split('.').length < 2) err(`allowedHosts: "${h}" quá rộng.`);
      }
    }
  }

  // defaults
  const d = config.defaults || {};
  if (config.defaults !== undefined && (typeof d !== 'object' || Array.isArray(d))) err('defaults phải là object.');
  for (const k of Object.keys(d)) if (!DEFAULT_KEYS.has(k)) warn(`defaults.${k}: khoá lạ, sẽ bị bỏ qua.`);
  checkOptions(d, 'defaults', err);
  if ((d.allowQueryTarget ?? true) === true && hosts.some((h) => ['*.larksuite.com', '*.feishu.cn', '*.larkoffice.com'].includes(h))) {
    warn('allowQueryTarget=true với *.larksuite.com: ai cũng tạo được link chờ tới bất kỳ tenant Lark nào. Cân nhắc tắt hoặc chỉ cho phép tenant của bạn.');
  }

  // routes
  const routes = config.routes || {};
  if (typeof routes !== 'object' || Array.isArray(routes)) {
    err('routes phải là object { "tên-route": { ... } }.');
    return { errors, warnings, stats: { routes: 0, listed: 0, scheduled: 0 } };
  }
  const seenTargets = new Map();
  let listed = 0;
  let scheduled = 0;

  for (const [id, r] of Object.entries(routes)) {
    const at = `routes.${id}`;
    if (!ROUTE_RE.test(id)) err(`${at}: tên route chỉ gồm chữ, số, "-" hoặc "_" (tối đa 40 ký tự).`);
    if (!r || typeof r !== 'object' || Array.isArray(r)) {
      err(`${at}: phải là object.`);
      continue;
    }
    for (const k of Object.keys(r)) if (!ROUTE_KEYS.has(k)) warn(`${at}.${k}: khoá lạ, sẽ bị bỏ qua.`);

    if (!r.to) err(`${at}.to: thiếu link đích.`);
    else {
      const c = checkTarget(r.to, hosts);
      if (!c.ok) err(`${at}.to: ${reasonText(c)}`);
      else {
        const key = c.url.toString();
        if (seenTargets.has(key)) warn(`${at}.to: trùng link với route "${seenTargets.get(key)}".`);
        else seenTargets.set(key, id);
      }
    }
    if (r.closedTo !== undefined) {
      const c = checkTarget(r.closedTo, hosts);
      if (!c.ok) err(`${at}.closedTo: ${reasonText(c)}`);
    }

    for (const k of ['title', 'message', 'closedTitle', 'closedMessage', 'description']) {
      if (r[k] === undefined) continue;
      if (typeof r[k] !== 'string') err(`${at}.${k}: phải là chuỗi.`);
      else if (r[k].length > MAX_TEXT) warn(`${at}.${k}: dài hơn ${MAX_TEXT} ký tự, sẽ bị cắt.`);
    }
    if (r.steps !== undefined) {
      if (!Array.isArray(r.steps)) err(`${at}.steps: phải là mảng chuỗi.`);
      else if (r.steps.length > MAX_STEPS) warn(`${at}.steps: chỉ hiện ${MAX_STEPS} bước đầu.`);
    }
    checkOptions(r, at, err);

    const from = r.activeFrom !== undefined ? parseTime(r.activeFrom) : undefined;
    const until = r.activeUntil !== undefined ? parseTime(r.activeUntil) : undefined;
    if (from === null) err(`${at}.activeFrom: không đọc được thời gian (dùng ISO-8601, vd 2027-01-31T17:00:00+07:00).`);
    if (until === null) err(`${at}.activeUntil: không đọc được thời gian.`);
    if (from && until && from >= until) err(`${at}: activeFrom phải trước activeUntil.`);
    if (from || until) scheduled++;
    if (until && until <= now && !r.closedTo) warn(`${at}: đã hết hạn và không có closedTo, người xem sẽ thấy thông báo "đã đóng".`);
    for (const k of ['activeFrom', 'activeUntil']) {
      if (typeof r[k] === 'string' && !/(Z|[+-]\d{2}:?\d{2})$/.test(r[k].trim())) {
        warn(`${at}.${k}: không ghi múi giờ, trình duyệt sẽ hiểu theo giờ máy người xem.`);
      }
    }

    if (r.listed !== undefined && typeof r.listed !== 'boolean') err(`${at}.listed: phải là true/false.`);
    if (r.listed) listed++;
    if (r.group !== undefined && typeof r.group !== 'string') err(`${at}.group: phải là chuỗi.`);
  }

  if (config.defaultRoute !== undefined && !Object.prototype.hasOwnProperty.call(routes, config.defaultRoute)) {
    err(`defaultRoute "${config.defaultRoute}" không có trong routes.`);
  }
  if (config.brand?.logo && !/^(https:\/\/|\.?\/|assets\/)/.test(config.brand.logo)) {
    err('brand.logo: chỉ nhận đường dẫn tương đối (assets/...) hoặc https://.');
  }

  return { errors, warnings, stats: { routes: Object.keys(routes).length, listed, scheduled } };
}

function checkOptions(o, at, err) {
  if (o.delay !== undefined && !(Number.isInteger(o.delay) && o.delay >= 0 && o.delay <= MAX_DELAY)) {
    err(`${at}.delay: số nguyên từ 0 đến ${MAX_DELAY}.`);
  }
  if (o.loader !== undefined && !LOADERS.includes(o.loader)) err(`${at}.loader: một trong ${LOADERS.join(', ')}.`);
  if (o.theme !== undefined && !THEMES.includes(o.theme)) err(`${at}.theme: một trong ${THEMES.join(', ')}.`);
  if (o.lang !== undefined && !LANGS.includes(o.lang)) err(`${at}.lang: một trong ${LANGS.join(', ')}.`);
  if (o.openIn !== undefined && !OPEN_MODES.includes(o.openIn)) err(`${at}.openIn: một trong ${OPEN_MODES.join(', ')}.`);
  if (o.accent !== undefined && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(o.accent)) err(`${at}.accent: mã màu dạng #rrggbb.`);
  for (const k of ['autoRedirect', 'showSource', 'allowQueryTarget', 'allowQueryText']) {
    if (o[k] !== undefined && typeof o[k] !== 'boolean') err(`${at}.${k}: phải là true/false.`);
  }
  if (o.passParams !== undefined) {
    if (!Array.isArray(o.passParams) || o.passParams.some((p) => typeof p !== 'string' || !p || p === '*')) {
      err(`${at}.passParams: mảng tên tham số, có thể kết thúc bằng * (vd "prefill_*"), không được là "*".`);
    }
  }
}

function reasonText(c) {
  return (
    {
      invalid_url: 'link không hợp lệ.',
      insecure_protocol: 'chỉ nhận https://.',
      credentials_in_url: 'link chứa user:password.',
      host_not_allowed: `host "${c.host}" không nằm trong allowedHosts.`,
    }[c.reason] || c.reason
  );
}

export { hostMatches };
