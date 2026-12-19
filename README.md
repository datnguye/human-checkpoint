<p align="center"><img src="https://raw.githubusercontent.com/datnguye/human-checkpoint/main/docs/assets/logo.svg" alt="human-checkpoint logo" width="96"></p>

# human-checkpoint

A captcha you win by scoring a basket. The server replays the shot and judges how you pulled the ball, because agents never miss and never wobble.

**[Play the demo](https://datnguye.github.io/human-checkpoint/)**

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/datnguye/human-checkpoint@main/src/widget/index.js"></script>
<human-checkpoint name="checkpoint" endpoint="/checkpoint" required></human-checkpoint>
```

```js
const checkpoint = createCheckpoint({ secret: process.env.CHECKPOINT_SECRET });
app.use('/checkpoint', nodeListener(checkpoint.fetch));
```

Any page, any framework, no dependencies. It slows agents down, it doesn't stop a determined one: keep your rate limits.

[Install](https://datnguye.github.io/human-checkpoint/install/) | [How it works](https://datnguye.github.io/human-checkpoint/how-it-works/) | [Spec](https://github.com/datnguye/human-checkpoint/blob/main/docs/agentic/spec.md) | [Contributing](https://github.com/datnguye/human-checkpoint/blob/main/CONTRIBUTING.md) | [MIT License](https://github.com/datnguye/human-checkpoint/blob/main/LICENSE)

[![buy me a coffee](https://img.shields.io/badge/buy%20me%20a%20coffee-donate-yellow.svg?logo=buy-me-a-coffee&logoColor=white&labelColor=ff813f&style=for-the-badge)](https://www.buymeacoffee.com/datnguye)
