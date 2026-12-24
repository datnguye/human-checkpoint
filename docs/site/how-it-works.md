---
hide: [navigation]
---

# How it works

1. The server signs a **challenge**: a random hoop near the top, a random ball near the bottom, 5 shots, 5 minutes.
2. The widget draws it over your page and records how the pointer moves.
3. The server replays the shot with the same physics. The widget's opinion about the basket is not asked for.
4. A basket is judged by its **motion**. At 100 points it's an agent, and agents get no pass.

| Signal | What gives an agent away | Points |
|---|---|---|
| `untrusted`, `webdriver` | a script made the events, or the browser admits it's automated | 100 |
| `clock` | the trace is longer than the time that really passed | 100 |
| `few`, `jump`, `rushed` | hardly any samples, one giant step, or under 120 ms | 100 |
| `smooth` | no tremor at all | 60 |
| `approach` | the mouse appeared on the ball without travelling there | 60 |
| `straight` | a pull a ruler would be proud of | 50 |
| `even` | every step the same length | 50 |
| `oneway` | never once corrected the aim | 40 |

## What it can't do

- **It's not a wall.** An agent written for this checkpoint, with a curve, a tremor and a correction, gets through. Keep your rate limits.
- **The thresholds come from simulated traces,** not from a study of real people. If it calls you an agent, please [open an issue](https://github.com/datnguye/human-checkpoint/issues) rather than question your existence.

## Privacy

The widget sends the shape of the window, the pointer samples around one shot, the pointer type (mouse, touch or pen), and whether the browser calls the events trusted and itself automated. It all goes only to your own server, which drops it after the verdict. No cookies, no fingerprints.

The widget's script is a separate matter: loaded from jsDelivr, the CDN sees the visitor's IP address, as any CDN does. [Host it yourself](install.md#1-the-page) to avoid that. This documentation site also loads its fonts from Google.
