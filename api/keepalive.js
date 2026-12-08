const crypto = require('node:crypto');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const KEEPALIVE_SECRET = process.env.KEEPALIVE_SECRET;

function send(res, status, body) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return res.status(status).json(body);
}

function authorized(req) {
  const supplied = Buffer.from(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  const expected = Buffer.from(String(KEEPALIVE_SECRET || ''));
  return expected.length > 0 && supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'Método não permitido.' });
  }
  if (!authorized(req)) return send(res, 401, { error: 'Não autorizado.' });
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) return send(res, 500, { error: 'Configuração do servidor incompleta.' });

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id&limit=1`, {
      headers: {
        apikey: SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return send(res, 502, { error: 'A consulta de atividade ao Supabase falhou.' });
    await response.body?.cancel();
    return send(res, 200, { ok: true });
  } catch {
    return send(res, 502, { error: 'Não foi possível consultar o Supabase.' });
  }
};
