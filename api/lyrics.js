// Steg 1 för en AI-låt: Claude skriver titel, låttext och en musikbeskrivning.
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const token = req => process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
const locked = req => process.env.APP_PASSWORD && req.headers['x-app-password'] !== process.env.APP_PASSWORD;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (locked(req)) return res.status(401).json({ error: 'password' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b || '{}'); } catch { b = {}; } }
  b = b || {};
  const desc = str(b.description, 600);
  const style = str(b.style, 200);
  const voice = str(b.voice, 40) || 'Automatisk';
  const own = str(b.ownLyrics, 3000);
  const seconds = Math.min(180, Math.max(30, Number(b.seconds) || 120));
  const instrumental = voice === 'Instrumental';
  if (!desc && !own) return res.status(400).json({ error: 'empty' });
  const t = token(req);
  if (!t) return res.status(503).json({ error: 'no-ai' });

  const prompt = `Du är låtskrivare och producent. Gör en låt utifrån användarens önskemål.
Beskrivning: "${desc || '(ingen, utgå från låttexten)'}"
Stil/genre: "${style || 'välj det som passar beskrivningen'}"
Röst: "${voice}"
Längd: ${seconds} sekunder.
${instrumental ? 'Låten ska vara INSTRUMENTAL utan sång. Lämna "lyrics" tom.' : own ? `Användaren har skrivit egen låttext. Behåll den ordagrant, lägg bara till sektionsmarkeringar som [Vers], [Refräng] om de saknas:\n"""${own}"""` : `Skriv en ny låttext på samma språk som beskrivningen (svenska om oklart). Anpassa längden: ungefär ${Math.round(seconds / 4)} rader totalt för ${seconds} sekunder. Använd sektionsmarkeringar som [Vers 1], [Refräng], [Brygga]. Gör refrängen catchy och lätt att sjunga.`}
Regler: nämn aldrig riktiga artister, band eller låtar, och kopiera aldrig befintlig låttext.
"prompt" ska vara en musikbeskrivning på engelska (max 400 tecken) för en AI-musikmodell: genre, tempo i BPM, tonart-känsla, instrument, sångröst (${instrumental ? 'no vocals, instrumental' : voice === 'Kvinnlig' ? 'female vocals' : voice === 'Manlig' ? 'male vocals' : 'välj röst'}), stämning och produktion.
Svara ENDAST med JSON: {"title":"kort titel","lyrics":"låttexten med radbrytningar","prompt":"..."}`;

  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'anthropic/claude-haiku-5.5', max_tokens: 1500, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!r.ok) {
      const msg = (await r.text()).slice(0, 500);
      console.error('lyrics AI', r.status, msg);
      return res.status(502).json({ error: 'ai', status: r.status, detail: msg.slice(0, 200) });
    }
    const j = await r.json();
    const txt = j.choices?.[0]?.message?.content || '';
    const o = JSON.parse(txt.match(/\{[\s\S]*\}/)[0]);
    return res.status(200).json({
      title: str(o.title, 80) || 'Min AI-låt',
      lyrics: instrumental ? '' : str(o.lyrics, 3000),
      prompt: str(o.prompt, 600),
      instrumental,
      seconds,
    });
  } catch (e) {
    console.error('lyrics error', e && e.message);
    return res.status(502).json({ error: 'parse', detail: String(e && e.message).slice(0, 200) });
  }
};
