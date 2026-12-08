# Sartori Babel Tower

**Video calls with real-time voice translation, using the Gemini Live API.**

![The join screen: camera preview on the left; name, shareable link and language choice on the right](docs/tela.jpg)

[Português](README.md) · [English](README.en.md) · [Español](README.es.md)

---

You speak your language. The other person hears theirs, in your voice. They answer, and you hear yours. No interpreter, nothing to install on anyone's phone — just a link.

Video and original voice go straight from one browser to the other over WebRTC. Only the audio that needs translating passes through the server, because the API key cannot be exposed in the browser. Rooms live in memory only: when the last person leaves, nothing remains.

## Installation

1. Create an empty folder.
2. Download [`instalar.bat`](https://raw.githubusercontent.com/brunnosarttori/sartori-babel-tower/main/instalar.bat) into it.
3. Double-click it.

The installer downloads the project, installs dependencies and asks for your Google key, checking that it works before saving it.

On other systems, or from the command line:

```bash
git clone https://github.com/brunnosarttori/sartori-babel-tower.git
cd sartori-babel-tower
npm install
cp .env.example .env     # fill in GEMINI_API_KEY
npm run check            # verifies key, model and setup payload
npm start                # http://localhost:8080
```

## What you need

- **Node.js 20** or newer
- **A Google AI Studio key**, at <https://aistudio.google.com/api-keys> — free
- **Any current browser**, on desktop or phone — Chrome, Safari, Edge, Firefox, Samsung Internet. **On a phone it works in any browser, and nobody installs an app: they just open the link.**
- **Headphones**, required: without them the translation loops back through the microphone and the model translates itself

> The key must come from **AI Studio**, not Vertex / Google Cloud. They are different services with different endpoints, and only AI Studio has a free tier.

## Using it

Run `iniciar.bat`. It starts the server, opens a Cloudflare tunnel and hands you a public link, already copied to your clipboard.

Send the link. Whoever opens it joins directly — no code, no room name to type. Each person picks their own language, and everything the other says arrives translated.

For yourself, on the same machine, `http://localhost:8080` is faster: it skips the tunnel.

**Shortcuts:** `M` mic, `V` camera, `L` subtitles, `T` translation.

## Features

- Up to 4 people per room, each in their own language
- 13 translation languages; interface in 10
- Original and translated subtitles, side by side
- Separate volume for original and translated voice
- Speaking indicator
- Conversation history, exportable
- Works in any phone browser, with or without a camera, with no app to install
- Joins with voice only if there is no webcam
- Live latency meter

## Latency

Measured with real speech, the same 4.90 s file in every condition:

| Condition | First translated audio |
|---|---|
| pt-BR → English, real time | 2.168 / 2.212 / 2.164 ms |
| pt-BR → Spanish | 2.070 / 2.005 ms |
| whole clip sent at once | **1.530 / 1.394 / 1.382 ms** |

The last row is the one that matters. Handed the whole sentence, with nothing to wait for, the model still takes **1.4 seconds**. That is pure processing; in real time it is ~2.1 s, and the difference is simply the time speech takes to exist.

**No network tuning changes this.** Method and details in [`docs/LATENCIA.md`](docs/LATENCIA.md).

## Cost and limits

The free tier covers the usage and **there is no monthly cap** — the rate limits page marks RPD as *Not set*. The limit is concurrency:

| | Free | Tier 1 (paid) |
|---|---|---|
| Translation sessions | 13 | 66 |
| Simultaneous 1:1 calls | **6 (12 people)** | 33 |

One translation session consumes 1,500 tokens per minute of audio (25 tokens per second), and the free tier gives 20,000 per minute.

A room where everyone speaks the same language costs zero sessions: there is nothing to translate.

On the paid tier, roughly **US$4.42 per hour** of a two-person conversation.

## Privacy

Audio goes to Google — that is where translation happens, and there is no way to translate without sending the voice.

**On the free tier, the official pricing table states that data is used to improve Google's products. On the paid tier it is not.** For client conversations, that is a contractual decision, not an engineering one.

The project itself stores nothing: no database, no recording, no log of who spoke to whom.

Recording or translating a conversation may require consent where you live. That responsibility is the user's.

## Layout

```
server/          HTTP, WebSocket, rooms
  translator.js  one Live API session per (speaker → language)
  room.js        rooms and the session pool
public/          interface
  worklets/      capture and playback on the audio thread
  js/i18n.js     10 interface languages
scripts/         diagnostics and startup
deploy/          24/7 server, if you ever want one
docs/            architecture, latency, hosting
```

## Documentation

- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) — why each piece is where it is
- [`docs/LATENCIA.md`](docs/LATENCIA.md) — targets, measurements and what to tune
- [`docs/SEGURANCA.md`](docs/SEGURANCA.md) — security audit, hardening and deploy checklist (Portuguese)
- [`docs/DEPLOY-CPANEL.md`](docs/DEPLOY-CPANEL.md) — why shared hosting will not do
- [`deploy/README-ORACLE.md`](deploy/README-ORACLE.md) — running it 24/7, for free

To diagnose the API on its own: `npm run check`, or `npm run check -- en your-voice.wav` to measure latency with your own speech.

The documentation files are in Portuguese.

## Known limitations

- Translation takes ~2 seconds to start. That belongs to the model; nothing on our side fixes it.
- Language detection confuses Spanish and Portuguese — Google documents this. It affects the original subtitle, not the translation.
- Voice imitation drifts after long pauses and during rapid speaker changes. A fixed voice can be set in `GEMINI_VOICE_NAME`.
- Above 4 people the WebRTC mesh degrades.
- On restrictive NAT (CGNAT) video may not get through; translation keeps working, since it is not peer-to-peer. Configure TURN in `public/config.js`.

## Author

Sartori Babel Tower was created by **Bruno Sartori**.

If the project was useful to you, have a look at my courses: **[brunnosarttori.com/cursos](https://www.brunnosarttori.com/cursos/)**, where I teach what I use to build things like this. The courses are taught in Portuguese.

Follow me: [X](https://x.com/brunnosarttori) · [Instagram](https://www.instagram.com/brunnosarttori) · [TikTok](https://www.tiktok.com/@brunnosarttori) — **@brunnosarttori** on all three.

## License

MIT. See [LICENSE](LICENSE).
