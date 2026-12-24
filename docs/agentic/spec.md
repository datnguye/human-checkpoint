# human-checkpoint: product spec

human-checkpoint asks a visitor to score one **basket** before a form goes through, and judges from the way they pulled the **ball** whether a **human** or an **agent** did it. It has 2 parts: a **widget** for any web page ([0002](decisions/0002-web-component.md)) and a **checkpoint** that runs on the site's server ([0003](decisions/0003-fetch-handler.md)).

## Widget

```html
<script type="module" src="…/src/widget/index.js"></script>
<form>
  <human-checkpoint name="checkpoint" endpoint="/checkpoint" required></human-checkpoint>
</form>
```

- `endpoint` is where the checkpoint is mounted. `name` is the form field that carries the **pass**. With `required`, the form can't be submitted without one.
- The widget shows one button, *I'm human*. Clicking it opens the **court** over the whole page, with the page still visible behind.
- The **hoop** is at a random place near the top of the window, the ball in a slingshot at a random place near the bottom. Both move with every new **challenge**.
- While a challenge is on its way, the court is empty and says *Setting up the court…*.
- When the window turns between portrait and landscape, a new challenge with a court of the new shape starts as soon as the ball is at rest.
- The visitor drags the ball back, with the main button when it's a mouse, and lets go. While they pull, the bands stretch and dots show the whole flight. The dots stop at the first thing the ball would hit.
- On release the bands speed the ball up until it leaves them at launch speed. It flies, spins and leaves a trail. When it hits something it's squashed for a moment and its spin changes; the hoop shakes when hit.
- The next shot starts shortly after the ball first hits the floor.
- A pull shorter than 20 units puts the ball back and costs nothing.
- **Outcomes:**
  - *basket*: the net swishes, confetti falls, the court closes, and the button becomes *Verified*. The widget fires `verified` with the pass in `detail.pass`.
  - *miss*: the ball returns for another shot. After the last shot, a new challenge starts.
  - *agent*: the court says the shot looked automated and starts a new challenge.
  - *expired*: a new challenge starts.
- After every answer the widget fires `shot` with the answer in `detail`. An answer that arrives before the ball lands is kept when the visitor leaves: a basket still counts. One that arrives later is dropped.
- When the checkpoint can't be reached, the court closes and the button says so; clicking it tries again.
- Escape and the close button leave the court. Focus returns to the button.
- The widget goes back to unverified when the pass expires, counted from when the answer arrived, and when the form is reset.
- The button follows the page's light or dark `color-scheme`.
- Status messages reach screen readers. With reduced motion there is no confetti, trail, squash or shaking.
- Dragging isn't possible for everyone. The site puts its own other way in (an email link, a support address) in the widget's slot, and the widget always shows it.
- `transport` is a property that replaces `fetch`, for pages that bring their own. It can be set before the widget's script has loaded.
- A content security policy has to allow the script's origin and the checkpoint's, nothing else. Inline styles can stay forbidden and Trusted Types required.
- Moving the widget to another document keeps its looks, but the court fits the window that loaded the script, so play it there.
- Forced colours don't change the court.
- The button never gets wider than the form around it.

The widget works in current Chrome, Edge, Firefox and Safari, and with the checkpoint on another origin.

## Court

The court is 1000 units high and as wide as the window's shape makes it, between 450 and 2400 units. It's scaled to fit the window, so every screen plays the same game.

- The hoop is seen from the side, its backboard on the side away from the ball. It's at least 120 units from the sides, the ball at least 70. They're 200 to 700 units apart sideways. The hoop is 160 to 300 units from the top, the ball 700 to 760.
- The ball can be grabbed within 60 units of its centre.
- The **pull** is the vector from where the visitor grabbed to where they let go, cut at 240 units. The ball leaves in the opposite direction, faster the longer the pull.
- The flight is the same on the widget and the server: the same code with a fixed time step.
- The rim, the backboard and the floor are solid: the ball bounces off and loses speed. A bank shot counts. The net slows the ball down.
- A basket is the ball's centre falling through the rim, even after it came up through the net.
- Every challenge can be solved.

## Checkpoint

`createCheckpoint({ secret })` returns `{ fetch, verify }`. `fetch` takes a web `Request` and returns a `Response`; it works under any path. `nodeListener(fetch)` turns it into a Node HTTP listener. The secret has at least 32 characters, or `createCheckpoint` throws. `now` and `random` replace the clock and the random source in tests.

| Route | Who calls it | Body | Answer |
|---|---|---|---|
| `POST …/challenge` | widget | `{ aspect }` | `{ challenge, court, shots }` |
| `POST …/shot` | widget | `{ challenge, trace }` | `{ outcome, shots }`, and `pass` and `expires` (milliseconds left) with a basket |
| `POST …/verify` | the site's server | `{ pass }`, with the secret as a bearer token | `{ success }` |

- A challenge is signed, lasts 5 minutes and allows 5 shots.
- The server never takes the widget's word for a basket: it computes the flight from the **trace**.
- A miss is not judged. A basket is, and an agent's basket ends the challenge.
- A pass is signed, lasts 5 minutes and works once. A challenge gives at most one.
- A wrong secret answers 401, a malformed `challenge` or `shot` body 400, an unknown route 404. A malformed `verify` body has no valid pass, so it answers `success: false`.
- A Node body over 256 KB answers 413 and closes the connection. A sender that is still sending may only see it close.
- `challenge` and `shot` can be called from any origin; `verify` can't be called from a browser on another site.
- The answer never says why a shot looked automated, unless the checkpoint was created with `explain: true`, which adds `signals`. That's for demos and tuning.

## Motion

The trace holds the pointer's **approach** to the ball and the **pull**, as `[x, y, milliseconds]` samples, the pointer type, whether every event was trusted, and the browser's `webdriver` flag. It has at most 300 approach and 4000 pull samples, in order of time, and the pull starts within reach of the ball. Each **signal** that fires adds its weight; at 100 the shot is an agent's ([0004](decisions/0004-score-the-motion.md)).

| Signal | Fires when | Weight |
|---|---|---|
| `untrusted` | a script made the events | 100 |
| `webdriver` | the browser says it's automated | 100 |
| `clock` | the trace is over 50 ms longer than the time the server measured since the challenge | 100 |
| `few` | the pull has under 8 samples | 100 |
| `rushed` | the pull took under 120 ms | 100 |
| `jump` | one step covers over half of the pull's path | 100 |
| `smooth` | the steps change without any tremor | 60 |
| `approach` | a mouse reached the ball in under 5 samples (touch and pens are exempt) | 60 |
| `straight` | the pull strays from a straight line by under 1.2% of its path | 50 |
| `even` | the steps are all about the same length | 50 |
| `oneway` | the pull never backs up to correct the aim | 40 |

No single weak signal blocks a visitor. A quick, straight flick by a human scores 90.

## Demo

A public page shows the widget in a form, plays agents against the checkpoint, and shows which signals each shot fired. It's part of the documentation, built with MkDocs Material from `docs/site/` and hosted on GitHub Pages ([0006](decisions/0006-mkdocs-site.md)). GitHub Pages has no server, so the checkpoint runs inside the page, and the page says so.
