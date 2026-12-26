# Third-Party Notices

This project bundles third-party audio components. Their licenses are reproduced or
summarised below. The project as a whole is distributed under **GPL-3.0-or-later**
(see `LICENSE`) because it includes GPL-licensed code.

---

## WebAudioFont — `app/vendor/webaudiofont/WebAudioFontPlayer.js`

- Upstream: <https://github.com/surikov/webaudiofont>
- Author: Sergey Surikov
- License: **GPL-3.0-or-later** (per the npm package `webaudiofont` metadata)

The bundled player is redistributed unmodified. Because GPL-3.0 code is included,
the combined work is licensed under GPL-3.0-or-later; the source of this project is
publicly available in this repository, which satisfies the GPL source requirement
for the GPL-covered parts.

## WebAudioFont instrument data — `0000_JCLive_sf2_file.js`, `0000_FluidR3_GM_sf2_file.js`

- Upstream: <https://github.com/surikov/webaudiofont>
- License: distributed as part of the same npm package (GPL-3.0-or-later), derived
  from freely redistributable SoundFont sources.

## FluidR3 GM SoundFont (samples and wavetable source)

- Original stereo version by **Frank Wen**, Copyright © 2000–2002
- Mono version by **Michael Cowgill**, Copyright © 2014–2017
- Temple Blocks instrument by **Ethan Winer**, Copyright © 2002
- Drumline percussion by **Michael Schorsch**, Copyright © 2016
- License: **MIT** — released under the MIT license, which requires that the
  copyright notices above be included in any derivative work. They are included
  here for that purpose.

Reference: <https://sources.debian.org/data/main/f/fluidr3mono-gm-soundfont/2.315-7/FluidR3Mono_License.md>

## Recorded grand piano samples — `app/vendor/samples/acoustic_grand_piano-ogg.js`

A set of base64-encoded OGG piano samples in the `MIDI.js` soundfont format,
derived from FluidR3 GM (see above). The OGG files were produced with
libVorbis ("Xiph.Org libVorbis").

## Microsoft.Web.WebView2

- Package: `Microsoft.Web.WebView2` (NuGet), used by the desktop host only.
- License: Microsoft's WebView2 SDK license (distributed via NuGet, not vendored
  in this repository).

## .NET

- Target framework `net9.0-windows`, licensed under the MIT license by the
  .NET Foundation.
