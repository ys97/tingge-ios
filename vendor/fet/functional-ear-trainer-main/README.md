# Functional Ear Trainer

An ear-training app built around the **Alain Benbassat functional method**: instead of
guessing intervals, you learn to feel what each note *does* inside a key. Every question
plays a cadence to establish the tonal centre, then a target note — and you name its
scale degree by its function (the note that "wants to resolve up to Do", not "a perfect
fourth above").

It ships as a small **Windows desktop app** (WinForms + WebView2, .NET 9) whose UI is
plain HTML/CSS/JavaScript, so the exact same front-end also runs in any modern browser —
including a phone on your local Wi-Fi.

## Features

**Two curricula, 32 graded levels**
- **Single-Note Training** — 4 chapters: fixed C major, roving major keys, minor
  tonality, and all 12 chromatic degrees.
- **Melodic Dictation** — 5 stages: tonic triad, major pentatonic, tetrachords, full
  major scale, then minor and chromatic phrases.
- Every level awards up to **3 stars** based on accuracy.

**Practice**
- Adjustable knobs for cadence speed, resolution speed, note gap, hands-free pause and
  auto-advance, persisted between sessions.
- **Hands-free mode** that plays, waits, and reveals without any clicking (practice only —
  it records no statistics).
- **Custom Session** builder: pick exercise type, tonality, key, octaves, degrees,
  question count, phrase length, tempo and max leap; save named setups and reload them.
- Full keyboard control (see below).

**Instruments** — 7 voices selectable in the practice-room settings:
WebAudioFont JCLive grand (default), WebAudioFont FluidR3 grand, a custom additive
"Concert Grand", recorded piano samples, warm Rhodes electric piano, classical
pluck/harp, and a warm strings pad.

**Statistics** — per-degree accuracy, session history, star records, and a per-note
detailed log exportable as JSONL.

**Presentation** — light/dark themes, and a responsive layout that reflows for phones.

## Running it

### Browser — no build required

```bash
node serve.js
```

Then open <http://localhost:8080>. You can also just open `app/index.html` directly in a
browser; `serve.js` exists so other devices (a phone) can reach it.

### Phone on the same Wi-Fi

Double-click **`Serve on Phone.bat`** (or run `node serve.js`) and open the printed
`http://192.168.x.x:8080` URL on the phone.

### Windows desktop app

Requires the [.NET 9 SDK](https://dotnet.microsoft.com/download) to build. The
WebView2 Runtime is already present on Windows 10/11.

```bash
dotnet run                          # run from source
dotnet publish -c Release -o dist    # build the standalone app into dist\
```

Then run `dist\FunctionalEarTrainer.exe`, or double-click
**`Launch Functional Ear Trainer.bat`**.

> **Note:** the launcher runs the executable in `dist\`, which serves the *copied*
> front-end at `dist\app\`. After editing anything under `app\`, re-publish — or mirror
> the files over quickly with `robocopy app dist\app /MIR`.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `1` `2` `3` `4` `5` `6` `7` | Diatonic degrees Do … Ti |
| `8` | High Do (octave) |
| `q` `w` `e` `r` `t` | Chromatic degrees ♭2, ♭3, ♯4, ♭6, ♭7 |
| `Space` | Replay the target note |
| `C` | Replay cadence + note |
| `H` | Play the resolution hint |
| `Enter` | Start / next question |

## Project layout

```
Program.cs                  WinForms + WebView2 host window
FunctionalEarTrainer.csproj .NET 9 project; copies app\** next to the executable
serve.js                    dependency-free static server for phone access
app/
  index.html                all screens: hub, practice room, builder, stats, settings
  styles.css                all styling (mobile rules at the bottom)
  app.js                    main controller: state, playback loop, stats, storage
  audio-engine.js           WebAudio synthesis, wavetable and sample playback
  curriculum.js             scale-degree metadata and both curricula
  vendor/webaudiofont/      WebAudioFont player + wavetable instrument data
  vendor/samples/           recorded piano samples (base64 OGG)
  proto/                    A/B timbre comparison lab (dev tool, not in the main flow)
docs/DEVELOPMENT-NOTES.md   implementation notes and decisions
```

## Data & privacy

There is no backend, no account and no network traffic. All progress, settings and
saved sessions live in the browser's `localStorage`. The desktop build additionally
exposes a small file-saving bridge used only when you choose to export a log, which
writes to `Documents\FunctionalEarTrainer`.

## License

Distributed under the **GNU General Public License v3.0 or later** — see [LICENSE](LICENSE).
The project bundles the GPL-3.0 WebAudioFont player, which is what makes the GPL apply.
Third-party components and their attributions are listed in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

The teaching method is Alain Benbassat's; this is an independent implementation and is
not affiliated with or endorsed by him.
