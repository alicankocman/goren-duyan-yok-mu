// HTTP yardimcilari: yanit, govde okuma, kimlik bilgisi

const ALLOWED = (process.env.ALLOWED_ORIGINS || process.env.ALLOWED_ORIGIN || '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/** Istek Origin'i izin listesindeyse onu dondurur (local + Amplify birlikte). */
export function corsOrigin(requestOrigin) {
  if (ALLOWED.includes('*')) return '*';
  const o = requestOrigin || '';
  if (ALLOWED.includes(o)) return o;
  return ALLOWED[0] || '*';
}

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const json = (status, body, requestOrigin) => ({
  statusCode: status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': corsOrigin(requestOrigin),
  },
  body: body === undefined ? '' : JSON.stringify(body),
});

export const ok = (body) => json(200, body);
export const created = (body) => json(201, body);
export const noContent = () => json(204);

export function parseBody(event) {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Geçersiz JSON gövdesi');
  }
}

/** Cognito JWT yetkilendiricisinden gelen kullanici bilgileri */
export function getUser(event) {
  const c = event.requestContext?.authorizer?.jwt?.claims;
  if (!c?.sub) return null;
  return { id: c.sub, email: c.email, name: c.name || c.email?.split('@')[0] || 'Kullanıcı' };
}

export function requireUser(event) {
  const u = getUser(event);
  if (!u) throw new HttpError(401, 'Bu işlem için giriş yapmalısınız');
  return u;
}

export const encodeCursor = (key) => (key ? Buffer.from(JSON.stringify(key)).toString('base64url') : null);
export function decodeCursor(c) {
  if (!c) return undefined;
  try { return JSON.parse(Buffer.from(c, 'base64url').toString('utf8')); }
  catch { throw new HttpError(400, 'Geçersiz sayfa imleci'); }
}
