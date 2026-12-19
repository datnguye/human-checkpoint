# Install

You need two things: the widget in your page and the checkpoint on your server.

## 1. The page

Works in plain HTML, WordPress, React, Vue, or that PHP form nobody dares to touch.

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/datnguye/human-checkpoint@main/src/widget/index.js"></script>

<form action="/signup" method="post">
  <human-checkpoint name="checkpoint" endpoint="https://your-server/checkpoint" required>
    <a href="mailto:help@example.com">Can't drag? Email us</a>
  </human-checkpoint>
  <button>Sign up</button>
</form>
```

Not everyone can drag a ball, so always put another way in between the tags. In production, replace `@main` with a tag or commit.

The widget fires `verified` (`event.detail.pass`) and `shot` (`event.detail.outcome`).

## 2. The server

```sh
npm install github:datnguye/human-checkpoint
```

```js
import http from 'node:http';
import { createCheckpoint } from 'human-checkpoint';
import { nodeListener } from 'human-checkpoint/node';

const checkpoint = createCheckpoint({ secret: process.env.CHECKPOINT_SECRET });
http.createServer(nodeListener(checkpoint.fetch)).listen(8787);
```

The secret needs at least 32 characters: `openssl rand -hex 32`. With Express, use `app.use('/checkpoint', nodeListener(checkpoint.fetch))` before `express.json()`. On Cloudflare Workers, Deno or Bun, `checkpoint.fetch` is the handler.

Used passes are remembered in memory, so run **one** server process for the checkpoint.

## 3. Check the pass

A pass works once, for 5 minutes. In the same Node process:

```js
if (!(await checkpoint.verify(form.checkpoint))) return refuse();
```

From any other language:

```sh
curl https://your-server/checkpoint/verify \
  -H "Authorization: Bearer $CHECKPOINT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"pass": "<the form field>"}'
# {"success":true}
```
