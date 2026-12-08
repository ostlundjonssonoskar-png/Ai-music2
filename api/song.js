// Steg 2 för en AI-låt: Eleven Music (via Vercel AI Gateway) gör själva låten som MP3.
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const token = req => process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
const locked = req => process.env.APP_PASSWORD && req.headers['x-app-password'] !== process.env.APP_PASSWORD;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (locked(req)) return res.status(401).json({ error: 'password' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b || '{}'); } catch { b = {}; } }
  b = b || {};
  const prompt = str(b.prompt, 600);
  const lyrics = str(b.lyrics, 3000);
  const instrumental = !!b.instrumental;
  // Högst 3 minuter: då ryms MP3-filen inom Vercels gräns för svarets storlek.
  const seconds = Math.min(180, Math.max(10, Number(b.seconds) || 120));
  if (!prompt) return res.status(400).json({ error: 'empty' });
  const t = token(req);
  if (!t) return res.status(503).json({ error: 'no-ai' });

  const text = instrumental
    ? `${prompt}\nInstrumental only, no vocals.`
    : lyrics
      ? `${prompt}\n\nLyrics:\n${lyrics}`
      : `${prompt}\nWith vocals. Write fitting lyrics in the same language as the description.`;

  // Prova flera modeller och, om parametern inte godtas, utan längdinställning.
  const tries = [];
  for (const model of ['elevenlabs/music-v2.5', 'elevenlabs/music-v2']) {
    tries.push({ model, opts: { elevenlabs: { musicLengthMs: seconds * 1000 } } });
    tries.push({ model, opts: null });
  }
  let last = { status: 0, msg: '' };
  for (const t2 of tries) {
    try {
      const body = { text: text.slice(0, 4000), outputFormat: 'mp3' };
      if (t2.opts) body.providerOptions = t2.opts;
      const r = await fetch('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + t,
          'ai-gateway-protocol-version': '0.0.1',
          'ai-speech-model-specification-version': '4',
          'ai-model-id': t2.model,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (r.ok) {
        const j = await r.json();
        if (j.audio) {
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'no-store');
          return res.status(200).send(Buffer.from(j.audio, 'base64'));
        }
        last = { status: 502, msg: 'inget ljud i svaret' };
      } else {
        last = { status: r.status, msg: (await r.text()).slice(0, 500) };
        console.error('music AI', t2.model, !!t2.opts, last.status, last.msg);
        // Nekad åtkomst eller slut på krediter: andra modeller hjälper inte.
        if ([401, 402, 403].includes(r.status)) break;
      }
    } catch (e) {
      last = { status: 502, msg: String(e && e.message) };
      console.error('song error', last.msg);
    }
  }
  if (/free tier/i.test(last.msg)) return res.status(402).json({ error: 'free-tier', status: 402, detail: 'free tier' });
  return res.status(502).json({ error: 'ai', status: last.status, detail: last.msg.slice(0, 200) });
};
