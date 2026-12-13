# AgriPulse AI (কৃষি সহকারী)

A Bangla farming assistant for Bangladesh: crop disease help, weather, market info, and a voice assistant
that listens to the farmer (Bangla) and answers by voice.

## What is in this repo

| Path | What it does |
|---|---|
| `index.html` | The whole app (pages, knowledge base, voice assistant, styles) |
| `images/` | All photos used in the app (hero, login, machines, backgrounds). Replace a file with a sharper photo of the **same name** to upgrade it |
| `icons/`, `icon.svg`, `manifest.webmanifest` | App icon and "install on phone" settings |
| `sw.js` | Tiny service worker: caches photos/icons so the app opens fast on slow networks |
| `config.js` | Small site settings (demo mode, API path) |
| `netlify/functions/ai.js` | Server function. Keeps the API key secret. Chat, photo diagnosis, speech-to-text, text-to-speech |
| `netlify.toml` | Netlify settings: routes `/api/ai`, allows the microphone, cache headers |
| `.env.example` | Shows which secret is needed (never commit the real one) |

## Put it on GitHub

```bash
cd agripulse-ai
git init
git add .
git commit -m "AgriPulse AI"
git branch -M main
git remote add origin https://github.com/<your-name>/<repo>.git
git push -u origin main
```

## Deploy (Netlify)

1. Netlify > Add new site > Import from Git > pick this repo. Leave the build command empty, publish directory `.`
2. Site configuration > Environment variables > add `GEMINI_API_KEY` (get one at https://aistudio.google.com/apikey)
3. Deploys > Trigger deploy. Open the site: the "Diagnose" page should say **Live AI on**.

(Quick way without Git: Netlify > Add new site > Deploy manually > drag this whole folder in. The AI function needs the Git/CLI deploy path.)

## Run locally

```bash
npm i -g netlify-cli
cp .env.example .env      # put your key inside
netlify dev
```

## Notes

- The login can be tested with the demo account shown on the login page. Set `demo:false` in `config.js` before a public launch.
- Language (বাংলা / English) and day/night work on the login screen and inside the app; the choice is remembered.
- Microphone needs HTTPS (Netlify gives this) and the browser permission set to Allow.
- This gives farming guidance, not a lab diagnosis. For pesticides, always read the label and ask the local agriculture officer (Krishi Call Center: 16123).
- The `/api/ai` endpoint uses your API key. Consider setting a usage limit in Google AI Studio.

## License

Add a license before making the repo public (for example MIT).
