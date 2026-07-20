# Side Quests with My Dog 💭🐕

**▶️ [Play it here](https://sonsycode26.github.io/side-quests-with-my-dog/)**

A tiny browser toy: pop the dog's thought bubble and get a spontaneous side quest
to go do together. Every quest is a small, genuinely doable real-world mission —
a sniffari, a puddle to stomp, a bench with the best view.

## Features

- **Pop for a quest** — tap the thought bubble and the dog dreams up something to do.
- **Five weather scenes** — Spring 🌼, Summer ☀️, Night 🌙, Rainy 🌧️ and Windy 🍃.
  Quests are tagged by scene, so the dog only suggests things that fit the weather.
- **Adventure journal** — completed quests are saved and counted, so you can look
  back on everything you've done together.
- **Saved locally** — your journal and chosen scene live in `localStorage`.
  No accounts, no server, nothing leaves your browser.

## Running it

It's plain HTML, CSS and JavaScript — no build step and no dependencies.

Because the page loads local assets, open it through a server rather than
double-clicking the file. A small no-cache dev server is included:

```bash
python3 serve.py          # http://localhost:8777
python3 serve.py 3000     # or pick your own port
```

Any static server works just as well (`python3 -m http.server`, `npx serve`, …).

## Project layout

```
index.html      markup and page structure
css/styles.css  all styling, including the per-scene themes
js/quests.js    the quest library, tagged by scene
js/store.js     localStorage helpers for the journal
js/app.js       rendering, interaction and scene switching
assets/         backgrounds, the thought bubble, and bark sounds
serve.py        dev server that disables caching
```

## Adding your own quests

Add an entry to the `QUESTS` array in [js/quests.js](js/quests.js):

```js
{ text: "Find the tallest tree in the park and say hello.", emoji: "🌳", modes: ["summer", "meadow"] }
```

`modes` accepts any of `summer`, `meadow`, `night`, `rainy`, `windy` — list every
scene the quest suits and it'll show up in those.
