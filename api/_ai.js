// Gemensam hjälpare: frågar en textmodell och förväntar sig JSON tillbaka.
// Provar Claude först och faller tillbaka på en gratismodell, så att låttext och
// AI-mix fungerar även på Vercels gratisnivå (utan köpta AI-krediter).
const MODELS = [
  { id: 'anthropic/claude-haiku-5.5', max: 1500 },
  { id: 'nvidia/nemotron-3.5-lightning-free', max: 6000 }, // gratis; resonerar först, behöver fler tokens
];

async function chatJSON(token, prompt) {
  let last = { status: 0, msg: '' };
  for (const m of MODELS) {
    try {
      const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: m.id, max_tokens: m.max, messages: [{ role: 'user', content: prompt }] }),
      });
      if (!r.ok) {
        last = { status: r.status, msg: (await r.text()).slice(0, 500) };
        console.error('AI', m.id, last.status, last.msg);
        if (r.status === 401) break; // fel nyckel: ingen modell hjälper
        continue; // 402/403 (t.ex. gratisnivån), 404, 429, 5xx: prova nästa modell
      }
      const j = await r.json();
      const txt = j.choices?.[0]?.message?.content || '';
      const found = txt.replace(/<think>[\s\S]*?<\/think>/g, '').match(/\{[\s\S]*\}/);
      if (!found) { last = { status: 502, msg: 'inget JSON-svar från ' + m.id }; continue; }
      return { ok: true, data: JSON.parse(found[0]), model: m.id };
    } catch (e) {
      last = { status: 502, msg: String(e && e.message) };
      console.error('AI', m.id, last.msg);
    }
  }
  return { ok: false, ...last };
}

module.exports = { chatJSON };
