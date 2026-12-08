// AI-mix: tar emot mätvärden från en låt och låter Claude välja masteringinställningar.
// Prompten byggs här på servern så att sidan inte kan användas som en öppen AI-proxy.
const STYLES = [
  'Balanserad och tydlig, som en proffsig radiomix',
  'Mer och fetare bas, klubbkänsla',
  'Klarare sång och mer närvaro i mellanregistret',
  'Högre och punchigare, mycket energi',
  'Varm och mjuk, lugn och behaglig',
];
const BANDS = ['sub_under_60Hz', 'bas_60_250Hz', 'lagmellan_250_800Hz', 'mellan_800_2500Hz', 'narvaro_2500_6000Hz', 'luft_over_8000Hz'];
const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0; };

function clean(a = {}) {
  const b = a.band_relativt_helheten_dB || {};
  return {
    langd_sek: num(a.langd_sek, 0, 36000),
    kanaler: num(a.kanaler, 1, 2),
    topp_dBFS: num(a.topp_dBFS, -120, 6),
    rms_dBFS: num(a.rms_dBFS, -120, 6),
    crest_dB: num(a.crest_dB, 0, 60),
    stereobredd_side_mot_mid_dB: num(a.stereobredd_side_mot_mid_dB, -120, 40),
    band_relativt_helheten_dB: Object.fromEntries(BANDS.map(k => [k, num(b[k], -120, 20)])),
  };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (process.env.APP_PASSWORD && req.headers['x-app-password'] !== process.env.APP_PASSWORD) return res.status(401).json({ error: 'password' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch { body = {}; } }
  body = body || {};
  const style = STYLES.includes(body.style) ? body.style : STYLES[0];
  const a = clean(body.analysis);

  const token = process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
  if (!token) return res.status(503).json({ error: 'no-ai' });

  const prompt = `Du är en erfaren mix- och masteringtekniker. Du får mätvärden från en låt (inte ljudet) och ska välja inställningar för en enkel masteringkedja: högpassfilter -> lowshelf -> peaking (lerighet) -> peaking (närvaro) -> highshelf -> stereobredd -> kompressor -> nivå till målvolym med mjuk limiter.
Önskad stil från användaren: "${style}".
Mätvärden (band_relativt_helheten_dB är filtrerad energi relativt hela signalen; typiska värden för en välbalanserad poplåt ungefär: sub -8, bas -4, lågmellan -6, mellan -9, närvaro -14, luft -22):
${JSON.stringify(a)}
Svara ENDAST med JSON i exakt detta format (siffror, inga enheter):
{"hp":Hz 20-60,"low":{"f":60-200,"g":dB -6..6},"mud":{"f":200-800,"g":dB -6..3,"q":0.5-3},"pres":{"f":1500-6000,"g":dB -4..6,"q":0.5-3},"high":{"f":6000-14000,"g":dB -4..6},"comp":{"th":dB -30..-6,"ratio":1.2-6,"att":sek 0.003-0.05,"rel":sek 0.05-0.5},"width":0.8-1.4,"target":mål-RMS i dBFS -16..-10,"why":"2-3 meningar på enkel svenska om vad du hörde i mätvärdena och vad du ändrade"}
Var försiktig: små justeringar låter oftast bäst. Om låten är mono (kanaler 1) ska width vara 1.`;

  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'anthropic/claude-haiku-5.5', max_tokens: 700, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!r.ok) {
      console.error('AI Gateway', r.status, (await r.text()).slice(0, 300));
      return res.status(502).json({ error: 'ai', status: r.status });
    }
    const j = await r.json();
    const txt = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    const m = txt.match(/\{[\s\S]*\}/);
    return res.status(200).json(JSON.parse(m[0]));
  } catch (e) {
    console.error('mix error', e && e.message);
    return res.status(502).json({ error: 'parse' });
  }
};
