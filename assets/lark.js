// Nhận diện link Lark / Feishu, kiểm tra domain được phép và dựng AppLink.
// Module thuần (không đụng DOM) để chạy được cả trên trình duyệt lẫn Node (test).

export const DEFAULT_ALLOWED_HOSTS = ['*.larksuite.com', '*.feishu.cn', '*.larkoffice.com'];

const LARK_SUFFIXES = ['larksuite.com', 'larkoffice.com'];
const FEISHU_SUFFIXES = ['feishu.cn'];
const REGION_LABELS = new Set(['sg', 'jp', 'us', 'eu']);

/** So khớp host với một mẫu: "example.com" (đúng tuyệt đối) hoặc "*.example.com" (gồm cả domain gốc). */
export function hostMatches(host, pattern) {
  if (!host || !pattern) return false;
  const h = String(host).toLowerCase().replace(/\.$/, '');
  const p = String(pattern).toLowerCase().trim();
  if (p.startsWith('*.')) {
    const base = p.slice(2);
    return h === base || h.endsWith('.' + base);
  }
  return h === p;
}

export function parseUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return new URL(raw.trim());
  } catch {
    return null;
  }
}

/**
 * Kiểm tra link đích có an toàn để chuyển hướng hay không.
 * Chỉ nhận https, không chứa user:pass, host phải nằm trong danh sách cho phép.
 */
export function checkTarget(raw, allowedHosts = DEFAULT_ALLOWED_HOSTS) {
  const url = parseUrl(raw);
  if (!url) return { ok: false, reason: 'invalid_url' };
  if (url.protocol !== 'https:') return { ok: false, reason: 'insecure_protocol' };
  if (url.username || url.password) return { ok: false, reason: 'credentials_in_url' };
  const list = Array.isArray(allowedHosts) && allowedHosts.length ? allowedHosts : DEFAULT_ALLOWED_HOSTS;
  if (!list.some((p) => hostMatches(url.hostname, p))) {
    return { ok: false, reason: 'host_not_allowed', host: url.hostname };
  }
  return { ok: true, url };
}

/** "lark" | "feishu" | null */
export function suiteOf(host) {
  if (!host) return null;
  if (FEISHU_SUFFIXES.some((s) => hostMatches(host, '*.' + s))) return 'feishu';
  if (LARK_SUFFIXES.some((s) => hostMatches(host, '*.' + s))) return 'lark';
  return null;
}

export function isLarkHost(host) {
  return suiteOf(host) !== null;
}

/** Tách tenant và region từ host, ví dụ "acme.sg.larksuite.com" → { tenant: "acme", region: "sg" }. */
export function tenantOf(host) {
  const suite = suiteOf(host);
  if (!suite) return { tenant: null, region: null };
  const suffix = [...LARK_SUFFIXES, ...FEISHU_SUFFIXES].find((s) => hostMatches(host, '*.' + s));
  const head = host.toLowerCase().slice(0, -(suffix.length)).replace(/\.$/, '');
  const labels = head ? head.split('.') : [];
  const tenant = labels[0] && !['www', 'applink', 'open'].includes(labels[0]) ? labels[0] : null;
  const region = labels.find((l, i) => i > 0 && REGION_LABELS.has(l)) || null;
  return { tenant, region };
}

// Thứ tự quan trọng: luật cụ thể đứng trước luật chung.
const PATH_RULES = [
  { type: 'base_form', re: /^\/share\/base\/form\/([\w-]+)/ },
  { type: 'base_dashboard', re: /^\/share\/base\/dashboard\/([\w-]+)/ },
  { type: 'base_share', re: /^\/share\/base\/(?:view|record)\/([\w-]+)/ },
  { type: 'base', re: /^\/base\/([\w-]+)/ },
  { type: 'base_app', re: /^\/app\/([\w-]+)/ },
  { type: 'docx', re: /^\/docx\/([\w-]+)/ },
  { type: 'doc', re: /^\/docs\/([\w-]+)/ },
  { type: 'wiki', re: /^\/wiki\/([\w-]+)/ },
  { type: 'sheet', re: /^\/sheets\/([\w-]+)/ },
  { type: 'slides', re: /^\/slides\/([\w-]+)/ },
  { type: 'mindnote', re: /^\/mindnotes\/([\w-]+)/ },
  { type: 'file', re: /^\/file\/([\w-]+)/ },
  { type: 'folder', re: /^\/drive\/folder\/([\w-]+)/ },
  { type: 'minutes', re: /^\/minutes\/([\w-]+)/ },
  { type: 'calendar', re: /^\/calendar(?:\/|$)/ },
  { type: 'approval', re: /^\/approval(?:\/|$)/ },
];

/** Nhóm loại tài nguyên, dùng cho icon và câu chữ mặc định. */
export const RESOURCE_GROUP = {
  base_form: 'form',
  base_dashboard: 'base',
  base_share: 'base',
  base: 'base',
  base_app: 'base',
  docx: 'doc',
  doc: 'doc',
  wiki: 'wiki',
  sheet: 'sheet',
  slides: 'slides',
  mindnote: 'doc',
  file: 'file',
  folder: 'folder',
  minutes: 'minutes',
  calendar: 'calendar',
  approval: 'approval',
  chat_invite: 'chat',
  applink: 'app',
  lark_page: 'app',
  external: 'link',
};

/**
 * Đọc một link và trả về loại tài nguyên Lark.
 * { type, group, token, suite, tenant, region, host }
 */
export function detectResource(raw) {
  const url = parseUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  const suite = suiteOf(host);
  const { tenant, region } = tenantOf(host);
  const base = { host, suite, tenant, region, token: null };

  if (!suite) return { ...base, type: 'external', group: RESOURCE_GROUP.external };

  if (host.startsWith('applink.')) {
    const type = url.pathname.startsWith('/client/chat/') ? 'chat_invite' : 'applink';
    const token = url.searchParams.get('link_token') || null;
    return { ...base, type, group: RESOURCE_GROUP[type], token };
  }

  for (const rule of PATH_RULES) {
    const m = url.pathname.match(rule.re);
    if (m) return { ...base, type: rule.type, group: RESOURCE_GROUP[rule.type], token: m[1] || null };
  }
  return { ...base, type: 'lark_page', group: RESOURCE_GROUP.lark_page };
}

/**
 * Dựng AppLink để mở một trang web Lark ngay trong ứng dụng Lark (desktop / mobile).
 * Link đã là applink thì giữ nguyên. Link ngoài Lark thì trả về null.
 */
export function buildAppLink(raw) {
  const url = parseUrl(raw);
  if (!url) return null;
  const suite = suiteOf(url.hostname);
  if (!suite) return null;
  if (url.hostname.toLowerCase().startsWith('applink.')) return url.toString();
  const base = suite === 'feishu' ? 'https://applink.feishu.cn' : 'https://applink.larksuite.com';
  return `${base}/client/web_url/open?mode=window&url=${encodeURIComponent(url.toString())}`;
}

/** Nhận biết môi trường từ User-Agent: đang ở trong app Lark/Feishu hay trình duyệt, mobile hay desktop. */
export function detectEnv(ua = '') {
  const s = String(ua);
  const inLark = /\b(Lark|Feishu)\/[\d.]+/i.test(s) || /LarkLocale/i.test(s);
  const ios = /iPhone|iPad|iPod/i.test(s);
  const android = /Android/i.test(s);
  const mobile = ios || android || /Mobile/i.test(s);
  return { inLark, mobile, ios, android };
}

/**
 * Chọn link cuối cùng để chuyển tới.
 * mode: "web" (mở link gốc), "app" (ép mở app Lark), "auto" (đang trong Lark hoặc link ngoài → web; còn lại → web).
 * "auto" giữ link web vì trình duyệt luôn mở được; nút "Mở trong app Lark" vẫn hiện để người dùng tự chọn.
 */
export function chooseHref(raw, mode = 'auto', env = { inLark: false }) {
  const app = buildAppLink(raw);
  if (mode === 'app' && app && !env.inLark) return { href: app, via: 'app' };
  return { href: parseUrl(raw)?.toString() ?? raw, via: 'web' };
}
