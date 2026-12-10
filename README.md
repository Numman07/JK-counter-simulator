# Interactive J-K Counter Simulator

An interactive web simulator for **2 / 3 / 4-bit asynchronous (ripple) and synchronous counters built with J-K flip-flops** — with a live circuit diagram, timing diagram, truth table and a single flip-flop playground.

> Built to make sequential logic visible: press a clock pulse and watch the count, the LEDs, the circuit wiring and the waveform all move together — in the correct order, 0 → 1 → 2 → 3 → 4 …

**Live demo:** https://Numman07.github.io/JK-counter-simulator/
*(replace `Numman07` after you enable GitHub Pages — see Deploy below)*

## Features

- **2 / 3 / 4-bit counters** — switch bit-width without reloading
- **Asynchronous (ripple) and synchronous modes** — compare them side by side
- **Up / Down counting**
- **Live SVG circuit** — J-K flip-flops, AND gates, clock bus / ripple lane, LEDs on every Q output. Clock enters the bottom of each flip-flop (triangle + bubble = negative-edge triggered), exactly as in a textbook.
- **Smooth, correct readout** — each pulse computes the full next state first and updates the display exactly once, so the LEDs / 7-segment display never flash ripple transients (no 1, 2, 0, 3 flicker). Ripple is shown as a light pulse on the clock wires, in the timing diagram and in the event log.
- **Readouts** — 7-segment, decimal, binary and hex, plus a “Counting order” strip showing the current and next count
- **Timing diagram** that grows with every pulse, and an event log
- **J-K flip-flop playground** — toggle J / K, pulse the clock, see Hold / Set / Reset / Toggle from the characteristic table
- **Async vs Sync comparison** with design equations
- **No build step, no dependencies** — plain HTML, CSS and JavaScript

## How it works

A J-K flip-flop follows its characteristic table:

| J | K | Q(next) |
|---|---|---------|
| 0 | 0 | Hold (no change) |
| 0 | 1 | Reset → 0 |
| 1 | 0 | Set → 1 |
| 1 | 1 | Toggle |

- **Synchronous:** every flip-flop shares one clock. Stage `i` gets `J = K = AND` of all lower Q outputs (Q for up-counting, Q̄ for down-counting), so all bits that need to change switch together.
- **Asynchronous (ripple):** only stage 0 gets the external clock. Each later stage is clocked by the previous stage's Q (up) or Q̄ (down), so the change ripples through — that is why the timing diagram shows staggered edges.

The simulator computes the next state atomically on each clock edge, then renders once. That is the fix for the flicker: intermediate ripple states are recorded for teaching, but never shown as the count.

## Project structure

```
JK-counter-simulator/
├── index.html          # Semantic HTML only — structure, no styles, no logic
├── css/
│   └── style.css       # All presentation: theme, layout, LEDs, SVG wires
├── js/
│   └── app.js          # All behaviour: counter logic, rendering, events
├── README.md
└── .gitignore
```

Why this structure — and why it matters:

1. **Separation of concerns.** HTML = structure, CSS = presentation, JavaScript = behaviour. A good coder never mixes all three in one file for a real project.
2. **No inline styles or inline handlers.** No `style="..."` attributes and no `onclick="..."`. Styles live in `css/style.css` as reusable classes; events are wired with `addEventListener` in `js/app.js`.
3. **One render per pulse.** State is computed first, then rendered once — the display can never show a half-updated count.
4. **Cacheable + maintainable.** Browsers cache `style.css` and `app.js` separately, and a teammate can find the logic without digging through markup.

A single-file HTML is fine for a quick demo or a chat share. For GitHub / a CV / LinkedIn, this multi-file layout is the best practice.

## Run locally

No server or install is needed — but opening `index.html` directly works, and a local server is the cleaner check:

```bash
# Option 1: just open it
open index.html        # macOS
# or double-click index.html in your file manager

# Option 2: local server (recommended)
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy to GitHub Pages

1. Create a public repository on GitHub named `JK-counter-simulator`.
2. Upload this whole folder (`index.html`, `css/`, `js/`, `README.md`) — or push it with Git:

   ```bash
   git init
   git add .
   git commit -m "Add interactive J-K counter simulator"
   git branch -M main
   git remote add origin https://github.com/Numman07/JK-counter-simulator.git
   git push -u origin main
   ```

3. In the repo, go to **Settings → Pages**, set Branch to `main` and folder to `/ (root)`, then **Save**.
4. After 1–2 minutes your site is live at `https://Numman07.github.io/JK-counter-simulator/`

Add that link to LinkedIn (Featured / Projects) and to your CV, for example:

> *Built an Interactive J-K Flip-Flop Counter Simulator (Async & Synchronous, 2/3/4-bit) with live circuit, timing diagram and logic visualisation — HTML, CSS, JavaScript.*

## Tech stack

- HTML5 (semantic)
- CSS3 (custom properties / variables, light + dark theme)
- Vanilla JavaScript (no framework, no build step)
- Inline SVG for the circuit and waveform

## License

MIT — free to use, learn from and extend.
