# Launch media

The walkthrough is edited from captures of the actual running SilentChange app.
It shows the controlled checkout example and its observable results. The seeded
mutation is a demonstration of the checker, not a coding-model benchmark.

Cuts, holds, captions, and playback speed are editorial choices. The video's
duration and transitions must not be presented as measured execution performance.
The written [demo guide](DEMO.md) provides the reproducible scenario and commands.

## Release assets

| File in `docs/media/` | Purpose |
| --- | --- |
| `silentchange-demo.mp4` | H.264 walkthrough with player controls |
| `silentchange-demo.gif` | Compact animated preview for the README |
| `demo-poster.jpg` | Still preview and fallback image |
| `social-preview.png` | Repository sharing image, designed for 1280 × 640 pixels |
| `*.vtt`, when present | WebVTT captions for compatible players |

Keep the recorded interface legible at the final playback size. A short GIF is a
preview; retain the MP4 and written demo for details. The app and its comparisons
work without playing any media.

## Source-download policy

`npm run package:source` includes all four final assets and any WebVTT captions.
It includes no recording intermediates, recursive ZIPs, installed dependencies,
build output, or private workspace metadata.

The packaging limits are explicit:

- The MP4 must remain **below 5 MiB**.
- The social-preview PNG must remain **below 1 MB**.
- The complete source ZIP must remain **below 10 MiB**.

If a limit is exceeded, packaging fails with an actionable message and leaves the
previous source archive intact. It does not silently omit the video. Once
`docs/media/` exists, all four release assets are required; an incomplete set fails.
Older source snapshots without that directory still package successfully and print
a notice that launch media is absent.

Media in `docs/media/` is repository documentation. Vite's application build does
not automatically publish this directory as site assets. A site video page would
need a deliberate asset route; none is assumed by this media bundle.

## Presenting the walkthrough on GitHub

Use the repository GIF or poster as a relative Markdown image. A normal relative
MP4 link provides a file link and remains useful as a fallback. For a native inline
video player, upload the MP4 through GitHub's Markdown attachment interface and
place the returned attachment URL by itself in a paragraph. Check the rendered
README after saving; a committed `.mp4` path is not a substitute for an uploaded
attachment URL.

GitHub supports video uploads in repository Markdown, including READMEs. Its
attachment guidance recommends H.264 and documents a 10 MB video limit for free
plans. Keep the canonical MP4 in this repository even when an attachment is used
for display. An external attachment is not part of the source ZIP.

For the repository social preview, upload `social-preview.png` through the
repository's **Settings → Social preview** control. GitHub recommends 1280 × 640
pixels, accepts PNG/JPG/GIF, and requires a file below 1 MB. The repository must be
public for that preview to be shared. Prepare the asset before launch and verify
the visible repository preview after configuring it.

### Primary references

- [GitHub: video uploads in repository Markdown](https://github.blog/changelog/2021-05-13-video-uploads-now-generally-available/)
- [GitHub: attaching files and video compatibility](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)
- [GitHub: standalone attachment URLs render as video players](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli)
- [GitHub: repository social-preview dimensions and file limits](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)

## Final encoding and verification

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
