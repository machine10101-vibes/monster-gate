/**
 * Web visit beacons for the admin Traffic tab. The browser sends ids it made itself
 * (a visitor id kept in localStorage, a session id kept for 30 idle minutes), the page
 * path, where the visit came from and the screen width. The device, browser and system
 * are read here from the user agent. No IP address and no account id are stored.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Pages that send a beacon. Anything else is filed under "other". */
export const VISIT_PATHS = ['/', '/play/', '/reset-password/', '/admin.html'];

const OWN_HOSTS = ['monstergate.online', 'www.monstergate.online', 'localhost', '127.0.0.1'];

const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|httpclient|axios|node-fetch|go-http|java\/|okhttp|scrapy|phantom|puppeteer|playwright|selenium|vercel|bingpreview|whatsapp|telegram|discord|skype|slackbot|twitterbot|linkedin|pinterest|redditbot|applebot|yandex|baidu|duckduck/i;

export function isBot(ua) {
  const s = String(ua || '');
  return s.length < 12 || BOT_RE.test(s);
}

/** Reads the device class, browser and system from a user agent. */
export function parseUserAgent(ua) {
  const s = String(ua || '');
  let os = 'Other';
  if (/iPhone|iPad|iPod/.test(s)) os = 'iOS';
  else if (/Android/.test(s)) os = 'Android';
  else if (/CrOS/.test(s)) os = 'ChromeOS';
  else if (/Windows/.test(s)) os = 'Windows';
  else if (/Mac OS X|Macintosh/.test(s)) os = 'macOS';
  else if (/Linux/.test(s)) os = 'Linux';

  let browser = 'Other';
  if (/Edg(e|A|iOS)?\//.test(s)) browser = 'Edge';
  else if (/OPR\/|Opera/.test(s)) browser = 'Opera';
  else if (/SamsungBrowser\//.test(s)) browser = 'Samsung Internet';
  else if (/Brave/.test(s)) browser = 'Brave';
  else if (/Firefox\/|FxiOS\//.test(s)) browser = 'Firefox';
  else if (/Chrome\/|CriOS\//.test(s)) browser = 'Chrome';
  else if (/Safari\//.test(s)) browser = 'Safari';

  let device = 'Desktop';
  if (/iPad|Tablet/.test(s) || (/Android/.test(s) && !/Mobile/.test(s))) device = 'Tablet';
  else if (/Mobi|iPhone|iPod|Android/.test(s)) device = 'Phone';
  return { device, browser, os };
}

/** The host a visit came from, or '' for direct visits and visits from this site. */
export function referrerHost(ref) {
  if (typeof ref !== 'string' || !ref || ref.length > 2048) return '';
  try {
    const host = new URL(ref).hostname.toLowerCase().replace(/^www\./, '');
    if (!host || OWN_HOSTS.includes(host) || OWN_HOSTS.includes(`www.${host}`)) return '';
    return host.slice(0, 120);
  } catch {
    return '';
  }
}

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[^\w.\-+ ]/g, '').trim().slice(0, max);
}

export function visitPath(path) {
  const p = typeof path === 'string' ? path.split(/[?#]/)[0].toLowerCase() : '';
  if (p === '' || p === '/' || p === '/index.html') return '/';
  const slashed = p.endsWith('/') || p.endsWith('.html') ? p : `${p}/`;
  if (slashed === '/play/index.html') return '/play/';
  if (slashed === '/reset-password/index.html') return '/reset-password/';
  return VISIT_PATHS.includes(slashed) ? slashed : 'other';
}

/**
 * Turns a beacon body and its user agent into a row for site_visits,
 * or null when it is a bot or the ids are not ones the browser made.
 */
export function sanitizeVisit(body, userAgent) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (isBot(userAgent)) return null;
  const visitorId = typeof body.visitorId === 'string' ? body.visitorId.toLowerCase() : '';
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.toLowerCase() : '';
  if (!UUID_RE.test(visitorId) || !UUID_RE.test(sessionId)) return null;
  const { device, browser, os } = parseUserAgent(userAgent);
  const width = Number(body.screenW);
  const lang = cleanText(body.lang, 16).toLowerCase().split(/[-_]/)[0] || '';
  return {
    visitor_id: visitorId,
    session_id: sessionId,
    path: visitPath(body.path),
    referrer_host: referrerHost(body.referrer) || null,
    utm_source: cleanText(body.utmSource, 60).toLowerCase() || null,
    device,
    browser,
    os,
    lang: lang || null,
    screen_w: Number.isFinite(width) && width > 0 && width < 20000 ? Math.round(width) : null,
    is_new_visitor: body.newVisitor === true,
    new_session: body.newSession === true,
  };
}
