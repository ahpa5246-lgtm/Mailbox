# ✦ Mailbox — مجرّة الرسائل
A shared celestial mailbox: select your star or planet, receive public messages, and unlock constellations. This is an original, working prototype with a real Node/SQLite backend, not a localStorage-only imitation.
## Run
Requires Node >=22.13 (Node 24 recommended).
```sh
npm ci
npm test
npm start
```
Visit http://localhost:3000. Choose a planet and create your galaxy; open its shared URL in a separate browser to leave a named or anonymous message. The owner key in the original device allows deletion and restoration on a second device.
## Moderation
- Each sender must explicitly consent to public display. Anonymous name is not stored.
- Owner removes a message using a private random token stored in the browser, never in the shared link. Save the recovery key privately.
- Anyone may report an abusive, spammy, privacy-violating or other message. Reports remain private. To enable platform administration, set a long random `ADMIN_KEY` (at least 16 characters) on the server, then enter it at الإدارة. Do not put it in the repository or public URL.
- Server stores a report snapshot for review even when a message is removed; production retention and moderation policy should be established before launch. In-memory simple rate limits are a prototype control, not complete anti-abuse protection.
## Persistence / deployment
Set `PORT`, `DB_PATH` (absolute path on a persistent volume), and `ADMIN_KEY`. Use Node 24 and HTTPS. SQLite is designed for one server instance; **a host that deletes its local disk will lose the messages.** No deployment is included here.
## Astronomical and visual references
- [ESA CESAR constellation educational guide](https://cesar.esa.int/upload/201911/10-12_yr_constellations_last.pdf) and [IAU Office of Astronomy for Education glossary](https://astro4edu.org/resources/glossary/term/39/): the Big Dipper is a prominent asterism within Ursa Major; here its seven principal visible points form the initial level (Mizar/Alcor is not counted separately). Shapes are illustrative and not measured coordinates.
- [Galaxia Para Ti](https://github.com/VicVisjA/galaxiaparati), [Galaxy Explorer](https://github.com/zjoooooo/galaxy-explorer), [Love Universe](https://github.com/mukand-mapara/love-universe) were conceptual/visual inspirations; no source copied.
- Uses [Three.js](https://github.com/mrdoob/three.js) (MIT). Procedural original visuals; no third-party media or music.
## Verification
`npm test` runs a real HTTP + SQLite integration test (including restart persistence, consent, anonymization, permission checks and private reporting) and constellation thresholds. Browser preview is not evidence of production security or scale readiness.

### Immersive view and deployment
- Hide or reveal the atlas using its own collapsible side rail; drag to orbit, scroll/pinch to zoom, Shift-drag or use arrows while the canvas is focused to pan. Reset restores the default camera.
- Faint stellar background and intermittent meteors are decorative; the browser's reduced-motion preference disables meteors.
- For Sites/Cloudflare deployments the Worker implements the same API using a durable D1 binding called DB and the SQL migrations in `drizzle/`. Configure the private ADMIN_KEY in hosted environment variables, never in source. Build with `npm ci && node scripts/build-worker.mjs`. The Node/SQLite local server remains supported.

Meteor events sample independent spawn delays, sky positions, directions, depth, brightness, colors, trail lengths and lifetimes. Trails are tapered, fade smoothly, and retain their world-space direction while the camera moves. The fallback renderer draws the same star field and timed meteors using Canvas 2D if WebGL is unavailable.

Each actual newly observed message triggers a short starlight reward; crossing a constellation boundary triggers a longer unlock sequence with its named star pattern. The visible galaxy refreshes every ten seconds while the tab is active and on return from a hidden tab. Repeated polls and deletions do not trigger rewards. The public homepage opens an empty galaxy of decorative stars. Message counts and rewards begin only when real messages arrive.

The colored My Galaxy button opens the most recently verified owned galaxy remembered on the current browser. It supports legacy saved keys, verifies ownership server-side, and opens the creation form if no owned galaxy is known. Owner credentials never appear in the share URL.
