# Development Notes

Implementation notes, decisions and gotchas for anyone working on this codebase.

## Architecture

The desktop host is deliberately thin. `Program.cs` creates a WinForms window, maps a
virtual host name (`ear.studio`) onto the `app\` folder with
`SetVirtualHostNameToFolderMapping`, and navigates to `index.html`. Everything else is
web code. `FindAppFolder()` looks for `app\` beside the executable and then walks up the
directory tree, so `dotnet run` from `bin\Debug` still finds the sources.

The only native surface exposed to JavaScript is a single host object, `nativeFile`,
with `SaveTextFile(name, content)`. It writes to `Documents\FunctionalEarTrainer` and
strips the path down to a bare file name to avoid traversal. In a plain browser this
object is absent, and the app falls back to a Blob download, so exports work either way.

State lives entirely in `localStorage`:

| Key | Contents |
| --- | --- |
| `fet_audio_settings_v1` | The five timing knobs |
| `fet_studio_progress_v2` | Totals, per-degree stats, level records, history, detail log |
| `fet_saved_sessions_v1` | Named custom-session configurations |

## Audio engine

`audio-engine.js` owns all sound. `playMidiNote()` dispatches on `this.instrument`, and
the voices fall into three families:

- **Wavetable** — WebAudioFont player loaded with `0000_JCLive_sf2_file.js` (default) or
  `0000_FluidR3_GM_sf2_file.js`.
- **Recorded samples** — base64 OGG data URIs in `acoustic_grand_piano-ogg.js`.
- **Synthesised** — additive/subtractive voices built from oscillators and envelopes.

Two decisions worth keeping:

- The sample set is **OGG, not MP3**. MP3 `decodeAudioData` failed inside WebView2.
- `decodeAudioData` is called in its **callback** form, which proved more reliable there
  than the promise form.

## Timing settings

Five knobs, persisted under `fet_audio_settings_v1`, loaded at startup, saved on every
slider change, and pushed back into the Settings UI on load:

| Setting | Default | Range |
| --- | --- | --- |
| `cadenceSpeed` | 0.7 | 0.4 – 1.6 |
| `resolutionSpeed` | 1.0 | 0.4 – 1.6 |
| `noteGapMs` | 550 | — |
| `handsFreeDelaySec` | 1.5 | — |
| `autoAdvanceMs` | 300 | — |

Helpers in `app.js`: `getTimingSettings()`, `applyTimingSettings()`,
`loadTimingSettings()`, `saveTimingSettings()`, `applyTimingSettingsToUI()`.

A saved custom session captures these five values alongside its musical settings via
`captureCustomConfig()` / `applyCustomConfig()`.

## Statistics and the detailed log

One `detailLog` entry is appended per answered note: timestamp, session id, mode, level,
key/tonality, target note and each attempt. It is exported as JSONL. Hands-free sessions
record nothing at all — the write is gated in both `showLevelCompleteModal` and
`handleUserDegreeInput`.

## Gotchas

- **WebView2 disables `alert()` and `confirm()`.** Destructive actions therefore use a
  click-again-to-confirm pattern instead of a dialog.
- **The launcher serves `dist\app\`, not `app\`.** Editing the front-end has no visible
  effect until you re-publish or `robocopy app dist\app /MIR`.
- **The "Hands-Free Pause" control exists only in Settings.** It was previously
  duplicated in the custom-session builder, which silently overrode the value back to
  2.5 s. Don't reintroduce a second control for it.
- The star badge in the hub header counts **stars, not levels** — 3 per level — which is
  why it reads "N / 48 ★" for 16-level curricula.
- The keyboard handler ignores events from `INPUT` and `SELECT` targets, so shortcuts
  never fire while a form field has focus.

## Possible next steps

- Make it installable as a PWA (offline + home-screen icon).
- Per-instrument gain trim; the voices are not level-matched today.
- Expose the two remaining hardcoded pauses (480 ms note feedback, 380 ms before the
  melody replay) as settings.
