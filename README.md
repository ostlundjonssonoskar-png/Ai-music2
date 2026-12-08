# Min musikspelare

En musikspelare där du skapar egna AI-låtar (som Suno), lägger in egna låtar, lyssnar på dem och låter AI mixa dem. Alla låtar kan laddas ner som MP3.

- `index.html` – själva sidan (spelare, spellista, AI-mix, MP3-kodning i webbläsaren)
- `api/lyrics.js` – Claude skriver titel, låttext och musikbeskrivning
- `api/song.js` – Eleven Music gör själva låten (upp till 3 minuter) som MP3
- `api/mix.js` – serverfunktion som skickar låtens mätvärden till Claude via Vercel AI Gateway och får tillbaka mixinställningar

## Lägg upp på Vercel

1. Gå till vercel.com/new och välj det här repot.
2. Låt alla inställningar vara som de är och tryck **Deploy**.

AI-mixen använder Vercels inbyggda inloggning (OIDC) mot AI Gateway. Om det inte fungerar: skapa en AI Gateway-nyckel i Vercel och lägg in den som miljövariabeln `AI_GATEWAY_API_KEY`. Utan AI gör sidan en automatisk mix i stället.

## Kostnad och lösenord

AI-låtarna kostar ungefär 0,0025 dollar per sekund musik (cirka 0,30 dollar för en låt på 2 minuter) och dras från Vercel-teamets AI-krediter. Alla som har länken kan skapa låtar. Lägg in miljövariabeln `APP_PASSWORD` i Vercel för att kräva ett lösenord – sidan frågar då efter det.

Låtarna sparas bara i webbläsaren på den enhet där du lägger in dem.
