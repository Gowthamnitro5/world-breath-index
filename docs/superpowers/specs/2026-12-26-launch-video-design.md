# Launch video — design

## Intent
A studio-quality demo video for the World Breath Index launch post on X,
which drives people to the live site (gowthamnitro5.github.io/world-breath-index)
and builds Gowtham's online presence.

## Decisions
- **Approach A:** real screen footage of the live site, composed in
  HyperFrames (HeyGen) and finished with ffmpeg. Rejected: B, pure motion
  graphics, because it doesn't prove the product exists.
- **Audio:** music only, no voiceover. The hook is carried by kinetic captions.
- **Music:** HyperFrames' licensed library if it has one; otherwise an
  original generated bed. Never an unlicensed track.

## Shape (about 28 s, 16:9 1080p; a 1:1 cut if HyperFrames allows)
Captions are first-person narration in Gowtham's voice (text, not voiceover).
| Time | Shot | Caption |
| --- | --- | --- |
| 0–3 s | Night globe, slow spin | "I built a map of the air that can't escape." |
| 3–6 s | Globe turns to South Asia, ranking appears | "Kolkata and Delhi are both choking today." |
| 6–9 s | Kolkata highlighted | "But in Kolkata, the wind has almost stopped. 2.7 km/h." |
| 9–14 s | Kolkata 3D city, slow drift | "So the smog just sits there." → "Worst trapped air on Earth right now." |
| 14–19 s | Delhi card, wind line to Lahore | "Delhi has more wind (9.7 km/h)." → "Today it's pointing Delhi's air toward Lahore, 424 km away." |
| 19–24 s | Orbit room | "Then I kept going." → "Same Earth. 32,531 tracked objects above it." |
| 24–28 s | End card | "Live data. Updated every morning." → "Find your city ↓" + URL |

Fact check (26 Dec, 11:30 local): Kolkata 277 (PM2.5 163, wind 2.7), Delhi 251
(PM2.5 214, wind 9.7 SE), Lahore 424 km at bearing 320°, 32,531 tracked objects
(CelesTrak). Avoid "Delhi's air is dirtier": raw CAMS says the opposite and the
uncertainty ranges overlap.

Numbers are read from `world.json` on the day of recording, never hard-coded.

## Constraints
- No Chrome automation badge or action labels in the frame: record a clean
  window, with automation driving a tab the recording doesn't show, or
  re-shoot by hand if needed.
- Captions must be readable when muted and on a phone (large, high contrast).
- Claims must match the data. No "forecast", no "sources attribution".
- Exported at X specs: H.264, AAC, ≤ 512 MB, ≤ 2:20.

## Prerequisites
1. **Site fixes before recording:** the forecast text (midnight bug), smoke
   blobs over the 3D city, and startup that blanks the page when one JSON
   fails (see `docs/REVIEW-2026-12-26.md`).
2. **HyperFrames signed in** (`/mcp` → claude.ai HyperFrames by HeyGen).

## Left to the builder
Exact motion style, fonts (match the site: Fraunces + IBM Plex Sans),
transitions, music tempo and cut points, and whether HyperFrames or ffmpeg
does each overlay, depending on what HyperFrames supports.
