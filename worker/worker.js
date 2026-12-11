const MAX_PTS = 1000, KEEP = 50;
const strip = s => s.replace(/[\u0000-\u001f<>&"'`]/g, '').trim();

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json; charset=utf-8',
    };
    const out = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    const board = (await env.BOARD.get('board', 'json')) || [];
    if (req.method === 'GET') return out(board.slice(0, 10));
    if (req.method !== 'POST') return out({ error: 'method' }, 405);

    let rec;
    try { rec = await req.json(); } catch { return out({ error: 'json' }, 400); }
    const name = typeof rec.name === 'string' ? strip(rec.name).slice(0, 20) : '';
    const pts = Number(rec.pts);
    if (!name || !Number.isInteger(pts) || pts < 0 || pts > MAX_PTS) return out({ error: 'invalid' }, 400);

    // تحديد المعدّل: طلب واحد لكل عنوان كل ١٠ ثوانٍ
    const ip = req.headers.get('CF-Connecting-IP') || 'x', rk = 'rl:' + ip;
    if (await env.BOARD.get(rk)) return out({ error: 'rate' }, 429);
    await env.BOARD.put(rk, '1', { expirationTtl: 60 });

    const i = board.findIndex(r => r.name === name);
    if (i >= 0) { if (pts > board[i].pts) board[i].pts = pts; } else board.push({ name, pts });
    board.sort((a, b) => b.pts - a.pts);
    await env.BOARD.put('board', JSON.stringify(board.slice(0, KEEP)));
    return out({ ok: true });
  },
};
