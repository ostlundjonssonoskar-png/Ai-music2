// Felsökning: visar om AI Gateway går att nå härifrån. Visar aldrig nycklar.
// Öppna /api/check i webbläsaren. /api/check?music=1 testar även musikmodellen (3 sekunder, nästan gratis).
const cut = s => String(s || '').slice(0, 400);

module.exports = async (req, res) => {
  const q = req.query || {};
  if (process.env.APP_PASSWORD && q.pw !== process.env.APP_PASSWORD) return res.status(401).json({ error: 'password' });
  const src = process.env.AI_GATEWAY_API_KEY ? 'AI_GATEWAY_API_KEY' : req.headers['x-vercel-oidc-token'] ? 'OIDC (header)' : process.env.VERCEL_OIDC_TOKEN ? 'OIDC (env)' : null;
  const token = process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  const out = { token: src || 'SAKNAS' };
  if (!token) return res.status(200).json(out);
  const H = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };

  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/credits', { headers: H });
    out.credits = { status: r.status, body: cut(await r.text()) };
  } catch (e) { out.credits = { error: cut(e.message) }; }

  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST', headers: H,
      body: JSON.stringify({ model: q.model || 'nvidia/nemotron-3.5-lightning-free', max_tokens: 2000, messages: [{ role: 'user', content: 'Svara bara: ok' }] }),
    });
    const t = await r.text();
    out.text = { status: r.status, body: r.ok ? cut((JSON.parse(t).choices || [{}])[0].message?.content) : cut(t) };
  } catch (e) { out.text = { error: cut(e.message) }; }

  if (q.music === '1') {
    try {
      const r = await fetch('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
        method: 'POST',
        headers: { ...H, 'ai-gateway-protocol-version': '0.0.1', 'ai-speech-model-specification-version': '4', 'ai-model-id': 'elevenlabs/music-v2.5' },
        body: JSON.stringify({ text: 'Short happy piano jingle', outputFormat: 'mp3', providerOptions: { elevenlabs: { musicLengthMs: 3000 } } }),
      });
      const t = await r.text();
      let audio = 0; try { audio = (JSON.parse(t).audio || '').length; } catch {}
      out.music = { status: r.status, body: r.ok ? `ljud: ${audio} tecken base64` : cut(t) };
    } catch (e) { out.music = { error: cut(e.message) }; }
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json(out);
};
