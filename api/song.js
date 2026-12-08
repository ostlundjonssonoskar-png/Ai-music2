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

  const text = instrumental || !lyrics
    ? `${prompt}\nInstrumental only, no vocals.`
    : `${prompt}\n\nLyrics:\n${lyrics}`;

  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + t,
        'ai-gateway-protocol-version': '0.0.1',
        'ai-speech-model-specification-version': '4',
        'ai-model-id': 'elevenlabs/music-v2.5',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: text.slice(0, 4000),
        outputFormat: 'mp3',
        providerOptions: { elevenlabs: { musicLengthMs: seconds * 1000 } },
      }),
    });
    if (!r.ok) {
      const msg = (await r.text()).slice(0, 500);
      console.error('music AI', r.status, msg);
      return res.status(502).json({ error: 'ai', status: r.status, detail: msg.slice(0, 200) });
    }
    const j = await r.json();
    if (!j.audio) return res.status(502).json({ error: 'no-audio' });
    const buf = Buffer.from(j.audio, 'base64');
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buf);
  } catch (e) {
    console.error('song error', e && e.message);
    return res.status(502).json({ error: 'fail' });
  }
};
