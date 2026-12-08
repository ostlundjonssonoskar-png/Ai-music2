# Min musikspelare

En musikspelare där du lägger in egna låtar, lyssnar på dem och låter AI mixa dem så de låter bättre. Den mixade låten kan laddas ner som MP3.

- `index.html` – själva sidan (spelare, spellista, AI-mix, MP3-kodning i webbläsaren)
- `api/mix.js` – serverfunktion som skickar låtens mätvärden till Claude via Vercel AI Gateway och får tillbaka mixinställningar

## Lägg upp på Vercel

1. Gå till vercel.com/new och välj det här repot.
2. Låt alla inställningar vara som de är och tryck **Deploy**.

AI-mixen använder Vercels inbyggda inloggning (OIDC) mot AI Gateway. Om det inte fungerar: skapa en AI Gateway-nyckel i Vercel och lägg in den som miljövariabeln `AI_GATEWAY_API_KEY`. Utan AI gör sidan en automatisk mix i stället.

Låtarna sparas bara i webbläsaren på den enhet där du lägger in dem.
