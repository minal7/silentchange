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
