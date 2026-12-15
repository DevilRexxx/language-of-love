# Language of Love — React · Three.js

An interactive 3D WebGL rose sculpted from **22,186** instances of *"I love you"* across **117 languages**.

> *"Love has no language, yet every language knows how to express it."*

## Features

- **22,186 Multilingual Text Particles**: Every petal, calyx sepal, thorn, stem segment, and leaf is rendered from real translated phrases across 117 languages.
- **4-Stage Cinematic Bloom Sequence**:
  - `bud` — Swirling cloud converges into a tight rosebud.
  - `stem` — Emerald stem, thorns, leaves, and calyx come into focus.
  - `bloom` — Phyllotactic petals unfurl layer by layer while the camera dives through the heart of the rose.
  - `quote` — Graceful pull-back reveal with poetic typography.
- **Custom GPU Instanced Shaders**: Dual `2048×2048` high-DPI Canvas texture atlases with tight glyph aspect ratios and billboarded `InstancedBufferGeometry` rendering in a single draw call.
- **Interactive Controls**: Drag to orbit, scroll/pinch to zoom, click phase dots (`bud`, `stem`, `bloom`, `quote`), or press `Replay`.

## Development

```bash
pnpm install
pnpm dev
```

## Build

```bash
pnpm build
```
