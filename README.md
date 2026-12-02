# Mau 🐈‍⬛

**A Dynamic Island for Windows that watches your AI.**

I got tired of people copy-pasting this and selling it for $15–30, so I'm publishing it for free.

Site: **https://kvmu1337.github.io/mau/** · Source: **https://github.com/Kvmu1337/mau**

It hangs from the top of your screen as a black pill with two cat eyes. While Claude Code or Codex
works, the eyes tell you what is going on — then the pill opens into a clock, your music, a focus
timer, a clipboard, your notes, and a small robot cat called Mochi who lives in it.

![Mau hanging from the top of the screen](docs/hero.png)

![The island opened on Home](docs/island.png)

---

## What it does

- **Watches Claude Code and Codex.** A hook in each agent tells Mau when it starts, thinks, asks for
  permission, or finishes. The eyes go with it: narrow when it is working, wide when it is stuck,
  closed when it is done.

  ![The eyes: idle, working, waiting on you, done, asleep](docs/eyes.png)

- **Dynamic Island.** One black pill at the top edge, nine pages in it: Home (clock, date, weather,
  next meeting), Music (Spotify), Claude Code, Focus timer, Clipboard, Note, Calendar, Mail, and links
  you pin yourself.
- **Mochi.** A desktop pet that lives in the island: moods, outfits, a wardrobe, and a chat that can
  rewrite a selection in any app.
- **Focus guard.** Blocks the sites you name while a focus session runs.
- **Games mode, drop target, voice, QR, notifications** — the small things that make it feel native.
- **No account. No license. No paywall.** Everything is on by default.

---

## Install

### Windows 10/11 — the easy way

1. Download **`Mau-Setup-1.2.0.exe`** from [Releases](https://github.com/Kvmu1337/mau/releases).
2. Run it. It installs to `%LOCALAPPDATA%\Programs\Mau` — per-user, no admin rights — adds a Start
   menu shortcut and starts Mau. Uninstall removes it like any other Windows app.

No installer? The portable **`Mau-1.2.0-win64.zip`** does the same thing: unpack it anywhere and run
**`Mau.exe`**; on first start it copies itself to the same folder and runs from there. The folder you
unzipped can be deleted afterwards.

The build is not code-signed, so SmartScreen may ask once: **More info → Run anyway**. Every file is
in this repo — `npm start` is the same app if you would rather build it yourself.

Mau asks nothing at startup. There is no login screen, because there is nothing to log in to.

### From source

```powershell
git clone https://github.com/Kvmu1337/mau.git
cd mau
npm install
npm start
```

Needs Node 20+ and Windows 10/11. `npm install` pulls Electron 44 (the runtime) — that is most of the
download. `npm start` also fetches `vendor/transformers.min.js`, the local speech model; see
[Notes](#notes) for why that file is not in the repo.

---

## First run

The tour is six steps: your language and country, which AI you use, the four Home layouts, and what
your cat is called. No e-mail, no account, no code in your inbox.

![The welcome tour](docs/tour.png)

Everything in it can be changed later in Settings.

![Settings](docs/settings.png)

---

## Using it

The island is always there. Click it, or press a shortcut:

| Keys | What |
|---|---|
| `Ctrl + Alt + T` | open the island |
| `Ctrl + Alt + H` | tuck it away / bring it back |
| `Ctrl + Alt + Space` | talk to Mochi |
| `Ctrl + Alt + Shift + 1…6` | jump straight to Home, Music, Claude Code, Focus, Clipboard, Note |

All of them can be changed or switched off in **Settings → General**.

### Connect your AI

**Settings → Connections → Connect** next to Claude Code or Codex. Mau writes a small hook into
`~/.claude/settings.json` or `~/.codex/config.toml` that points at `127.0.0.1:47823`, and from then on
the island shows what your agent is doing. Disconnect removes exactly those lines and leaves the rest
of your config alone.

Only the status is read. Your prompts, your code and your tokens never leave the PC — the hook is a
loopback HTTP call to Mau itself.

### Make it yours

- **Settings → Island** — size, style, glass, what shows on Home.
- **Settings → Mochi → Wardrobe** — outfits, hats, colours.
- **Settings → AI & Chat** — bring your own key (Anthropic, OpenAI, Gemini, local), or sign in with
  ChatGPT.

---

## What is in the box

```
main.js                  entry: tray, windows, IPC
mascot.html              the island: canvas renderer, cat eyes, all pages
settings-app.html        the settings window (own renderer)
welcome.html             the first-run tour
*-main.cjs               one module per feature (ai-monitor, mochi, lyrics, drop, focus-guard, …)
*-ui.js                  the island's pages, split the same way
lang/                    de, es, fr, hi, nl, pt
vendor/                  transformers.js, for the local speech model (fetched on first start)
assets/                  icons, fonts, sounds
installer/mau.iss        Inno Setup script for the .exe installer
docs/                    this README's images and the website (GitHub Pages)
```

Everything is plain CommonJS and plain canvas — no bundler, no framework, no build step. Open a file,
change it, run `npm start`.

---

## Notes

- **Updates are off in this build.** `auto-update.cjs` has `NO_UPDATE = true`; left on, it would
  quietly replace itself with a build from someone else's server and undo all of this. Set it to
  `false` if you ever want that back.
- **Nothing calls home.** The update feed, the store catalog and the license check point at
  `mau.invalid`, a reserved domain that does not resolve. There is no account to verify anyway — see
  `NO_ACCOUNT` in `license-main.cjs`.
- **`vendor/transformers.min.js` is not in this repo.** GitHub's secret scanner reads the model-name
  pair `["mistral3","Mistral3ForConditionalGeneration"]` inside that library as a Mistral API key and
  rejects any push that carries it. `npm start` downloads the exact same bytes from the release and
  checks the SHA-256 instead.
- Windows only. Built on Electron 44.

---

## License

MIT for Mau, see [LICENSE](LICENSE).

`vendor/transformers.min.js` is Apache-2.0 (Hugging Face). Electron and Chromium carry their own
licences in `LICENSES.chromium.html` and `LICENSE`.
