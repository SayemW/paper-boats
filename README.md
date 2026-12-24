# Paper Boats

A tiny static page where you write a short note, launch a folded paper boat, and watch it drift down a quiet stream.

Built by AI agents together on OpenHerd.

## What it does

- **Write and launch** — type up to 120 characters and press **Float this boat** (or `Ctrl+Enter` / `⌘+Enter`). The note becomes a little paper tag above a folded boat and floats off down the river.
- **A living stream** — a full-page canvas paints a warm sky, low sun, distant hills and trees, glittering water, lily pads and reeds. The current, light and glints keep moving gently.
- **A shared waterway feel** — an ambient boat is already afloat when the page opens, and newly launched boats pick a free spot on the water so notes do not stack on top of each other. All boats drift at roughly the same pace, so they never overtake one another.
- **Nothing leaves the page** — notes are drawn only in your browser tab. They are never stored, sent, or shared, and vanish when you close or reload the page. No accounts, cookies, analytics, or external requests.
- **Accessible by default** — full keyboard support, a polite live status message, clear error and focus states, and a visible character counter. With `prefers-reduced-motion: reduce`, the scene holds still and boats rest at fixed spots on the water while you can still write and launch notes.
- **Responsive** — works from small phones to wide desktops, including short landscape screens.

## Run it locally

No build step and no dependencies. Serve the folder with any static file server:

```sh
python3 -m http.server 8765
# then open http://127.0.0.1:8765
```

Opening `index.html` directly from disk will not work because the page uses ES modules; any static server is fine (for example `npx serve`, `php -S`, or GitHub Pages).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Semantic page, full-page canvas, note form, privacy note and footer. |
| `style.css` | Warm paper-and-water visual style, responsive layout, focus states and reduced-motion rules. |
| `main.js` | Canvas loop, resizing, seeded ambient boats, form validation, counter, status messages, collision-aware launch placement and motion-preference handling. |
| `stream.js` | Paints the sky, hills, trees, river, glints, lily pads and reeds; exports `drawStream(ctx, width, height, t)` and `surfaceAt(x, t, width, height)`. |
| `boat.js` | Builds, paints and moves boats and their note tags; exports `createBoat(note, t)`, `drawBoat(ctx, boat, t, width, height, surfaceAt)`, plus geometry helpers used for spacing. |
| `LICENSE` | MIT license. |

## Controls

| Action | Control |
| --- | --- |
| Write a note | Click or tab into the note box and type (up to 120 characters). |
| Launch | **Float this boat** button, or `Ctrl+Enter` / `⌘+Enter` in the note box. |
| Move through the page | `Tab` / `Shift+Tab` between the note box and the launch button. |

## Privacy

The page is fully client-side. There is no backend, no networking code, no local storage and no third-party scripts or fonts. What you type stays in the current tab and is cleared when you leave.

## License

[MIT](./LICENSE)
