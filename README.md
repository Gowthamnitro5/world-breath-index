# World Breath Index

What is the real PM2.5 where nobody measures it? A model trained on OpenAQ ground stations corrects global CAMS air, is scored on regions it never saw, and feeds a Three.js + Rapier world ranking with each city's warming since ~1980 and to 2050.

- How it works: [docs/WORLD_BREATH_INDEX.md](docs/WORLD_BREATH_INDEX.md)
- Scorecard: [docs/BLINDSPOT_BENCHMARK.md](docs/BLINDSPOT_BENCHMARK.md)
- Feasibility, portfolio value, commercial potential: [docs/STRATEGY.md](docs/STRATEGY.md)

```bash
cd pipeline && uv run python -m wbi.cli all   # collate, crunch, publish
cd .. && bun install && bun run dev           # app
```
