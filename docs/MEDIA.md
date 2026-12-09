# Launch media

SilentChange has a **40-second v0.3 launch film** and a retained **32-second
walkthrough**. The launch film is the current introduction: it includes store setup
presets and agent repair prompts. The historical walkthrough remains a detailed
view of the original checkout review and HTML export flow.

Both use captures of the actual running application. Their checkout changes are
controlled examples, not observed output from a coding model. Cuts, camera moves,
holds, captions, and playback speed are editorial choices; video duration is not
a measure of application execution time. The [demo guide](DEMO.md) gives the
reproducible scenario and commands.

## Current launch film — v0.3

[Watch the 40-second film](media/silentchange-launch.mp4) ·
[Animated preview](media/silentchange-launch.gif) ·
[Poster](media/launch-poster.jpg) ·
[WebVTT transcript](media/silentchange-launch.vtt) ·
[SubRip transcript](media/silentchange-launch.srt)

The updated film preserves the approved charcoal, warm-white, and orange design,
animated typography, restrained product-camera motion, and original electronic
score. All product inserts were refreshed from the v0.3 app. The new feature shots
use a continuous native crop from the store preset and currency fields through the
copied setup prompt, and a continuous native crop of the actual output table with
its sticky **Copy repair prompt** toolbar. The setup shot shows Physical goods, USD,
and JSON snapshots; it does not depict an automatic live-store connection.

The main example remains a $270 basket with one 10% coupon. The $27 discount is
unchanged; shipping changes from an expected $0 to $15. The captured comparisons
use contract version 3 with the default numerical policy values.

| Time | Scene |
| --- | --- |
| 00:00–00:04 | The UI changed. |
| 00:04–00:08 | So did free shipping: $0 becomes $15. |
| 00:08–00:12 | SilentChange brand reveal. |
| 00:12–00:18 | Current comparison overview: 16 checks, three regressions, 13 preserved. |
| 00:18–00:24 | Shipping evidence: expected $0, baseline $0, candidate $15. |
| 00:24–00:28 | Passing control: all 16 scenarios preserved. |
| 00:28–00:31 | Built around your store: choose a preset and copy the setup. |
| 00:31–00:34 | Give your agent the evidence: copy a repair prompt from the real finding. |
| 00:34–00:40 | Catch the quiet changes; project URL and declared coverage. |

The film shows store setup, prompt handoff, and evidence handoff. It does not depict
an agent repairing the application automatically, and it does not imply coverage
beyond the declared scenarios and expected fields.

### Encoding and accessibility

| Repository asset | Dimensions and encoding | Exact file size |
| --- | --- | ---: |
| `silentchange-launch.mp4` | 1920 × 1080; H.264 High, level 4.1; 30 fps; `yuv420p`; 40.000 seconds | 5,167,821 bytes |
| `silentchange-launch.gif` | 960 × 540; six edited frames; 128-color palette; 15-second loop | 260,500 bytes |
| `launch-poster.jpg` | 1920 × 1080; JPEG | 149,420 bytes |
| `silentchange-launch.vtt` | Nine WebVTT cues covering the complete film | 940 bytes |
| `silentchange-launch.srt` | Nine SubRip cues covering the complete film | 950 bytes |

The MP4 uses `libx264`, the `medium` preset, CRF 19, and `+faststart`. Its 48 kHz
stereo soundtrack is encoded as AAC at 192 kbit/s. The music is original procedural
synthesis, with no stock recordings, samples, or vocals. The on-screen headlines
carry the story when muted; the VTT and SRT files provide separate timed transcripts.

The GIF is a lightweight preview made from six selected film frames. Its holds
are 2, 2.5, 2.5, 3, 3, and 2 seconds. It is intentionally silent and does not include
all of the MP4's motion. Keep the full film accessible from the preview.

A separate 1080 × 1920 vertical composition and editable production source are
maintained alongside the film deliverables. The repository carries the landscape
edition to keep the downloadable application source compact.

Verification includes full decoding of both MP4 compositions, 1,200 frames per
film, matching 40-second audio and video tracks, expected codecs and dimensions,
MP4 fast-start layout, visual review of the updated product shots in both formats,
and the GIF's frame count, durations, and size. The original soundtrack bytes and
the retained story/end-card scene code are unchanged from the approved film.

## Repository assets and source download

| File in `docs/media/` | Purpose |
| --- | --- |
| `silentchange-launch.mp4` | Current v0.3 launch film with original audio |
| `silentchange-launch.gif` | Compact preview for the README |
| `launch-poster.jpg` | Current launch-film still and fallback |
| `silentchange-demo.mp4` | Historical 32-second walkthrough |
| `silentchange-demo.gif` | Historical walkthrough preview |
| `demo-poster.jpg` | Historical walkthrough still |
| `social-preview.png` | Repository sharing image at 1280 × 640 |
| `*.vtt`, `*.srt` | Timed text for compatible video players and editors |

`npm run package:source` includes all seven required media assets and the WebVTT/SubRip
caption files. It excludes recording intermediates, production source/audio files,
recursive ZIPs, installed dependencies, build output, and private workspace data.

The packaging limits are explicit:

- The current launch MP4 must remain **below 8 MiB**.
- The historical walkthrough MP4 must remain **below 5 MiB**.
- The repository social-preview PNG must remain **below 1 MB**.
- The complete application source ZIP must remain **below 10 MiB**.

The current launch GIF also meets a **1 MB preview budget**. If a packaging limit
is exceeded, the script leaves the previous source archive intact and reports the
problem; it does not silently omit an asset. Once `docs/media/` exists, all seven
required assets must be present.

Media in this directory is repository documentation. Vite does not automatically
publish `docs/media/` as application assets. The workspace and its comparisons
remain usable without playing any media.

## Presenting video on GitHub

Use the repository GIF or poster as a relative Markdown image linking to the
canonical MP4. For a native inline video player, upload that MP4 through GitHub's
Markdown attachment interface, then place the returned attachment URL alone in a
paragraph. Verify the rendered README after saving. A committed `.mp4` link is a
useful fallback; an attachment URL is separate from the source ZIP.

For the repository social preview, upload `social-preview.png` through the
repository's **Settings → Social preview** control. The prepared file follows the
1280 × 640 design and sub-1 MB project budget. Verify the visible sharing image
after configuring it.

### Primary references

- [GitHub: video uploads in repository Markdown](https://github.blog/changelog/2021-05-13-video-uploads-now-generally-available/)
- [GitHub: attaching files and video compatibility](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)
- [GitHub: standalone attachment URLs render as video players](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli)
- [GitHub: repository social-preview dimensions and file limits](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)

## Historical walkthrough — 32 seconds


The delivered walkthrough is **32.000 seconds**. It uses actual browser captures
of the checkout comparison, shipping evidence, passing control, and opened HTML
export. The captured workspace used contract version 3 with the default numerical
policy values. Crops and editorial captions improve readability; no application
values or interface elements were fabricated.

| Asset | Dimensions and encoding | Exact file size |
| --- | --- | --- |
| `silentchange-demo.mp4` | 1440 × 900; H.264 High profile, level 4.0; 24 fps; `yuv420p`; no audio track | 721,364 bytes |
| `silentchange-demo.gif` | 960 × 600; six edited frames; 128-color palettes; looping 32-second sequence | 433,895 bytes |
| `demo-poster.jpg` | 1440 × 900; JPEG | 126,300 bytes |
| `social-preview.png` | 1280 × 640; PNG | 134,331 bytes |
| `silentchange-demo.vtt` | Six WebVTT cues spanning the full walkthrough | 580 bytes |

The MP4 uses `libx264`, the `medium` preset, CRF 21, a 1000 kbit/s maximum
encoding rate, a 2000 kbit buffer, and `+faststart`. Its metadata precedes the
video payload so playback can start before the full file downloads. There are
five 0.30-second editorial fades. The GIF uses direct scene changes to retain
sharp text and a small download.

| Time | Scene |
| --- | --- |
| 00:00–00:05 | The consequence: a $270 basket gains $15 shipping |
| 00:05–00:11 | Controlled checkout comparison: 16 checks, 3 regressions |
| 00:11–00:18 | Shipping evidence: expected $0, baseline $0, candidate $15 |
| 00:18–00:24 | Passing control: all 16 scenarios preserved |
| 00:24–00:29 | Actual standalone HTML evidence report |
| 00:29–00:32 | Closing title and the real shipping finding |

Verification included a full MP4 decode without errors, codec/duration/frame-rate
inspection, a check of the fast-start file layout, and visual inspection of the
encoded shipping-evidence frame. GIF frame intervals were checked as
5, 6, 7, 6, 5, and 3 seconds. All assets meet their stated size budgets, including
the GIF's additional 4 MiB preview budget. The timing is editorial and is not a
measurement of comparison execution speed.
