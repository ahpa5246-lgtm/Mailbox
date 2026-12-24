# Immersive galaxy
Keep existing message APIs and constellation progress unchanged. Use the existing Three.js renderer rather than adding another animation library.
- [ ] Browser test: atlas toggle expands the canvas and reopens without losing messages; immersion toggle removes introduction and allows exit; phone layout retains an accessible toggle.
- [ ] Unit test: distance limits permit close exploration, meteor phases have inactive intervals and bounded visible progress.
- [ ] Implement an accessible atlas toggle and dive mode, keep reset and zoom controls, add pan with Shift+drag and keyboard.
- [ ] Expand the faint background field with deterministic sizes; add a few staggered, tapered meteor trails respecting the motion setting.
- [ ] Run full tests, verify real desktop/mobile screenshots, publish the narrowly scoped changes.
