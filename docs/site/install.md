---
hide: [navigation]
---

# Install

You need two things: the widget in your page and the checkpoint on your server.

## 1. The page

Works in plain HTML, WordPress, React, Vue, or that PHP form nobody dares to touch.

```html
<script type="module"
  src="https://cdn.jsdelivr.net/npm/human-checkpoint@1/src/widget/index.js"></script>

<form action="/signup" method="post">
  <human-checkpoint name="checkpoint" required
    endpoint="https://your-server/checkpoint">
    <a href="mailto:help@example.com">Can't drag? Email us</a>
  </human-checkpoint>
  <button>Sign up</button>
</form>
```

The script comes from jsDelivr, a public CDN. To keep every request on your own domain, copy `src/widget/` and `src/rules/` from the npm package to your site, side by side, and point the script there. With a bundler, `import 'human-checkpoint/widget'` does it.

### Another way in

Not everyone can drag a ball. Whatever you put between the tags is always visible: an email link, a support page, a phone number.

The widget fires `verified` (`event.detail.pass`) and `shot` (`event.detail.outcome`). To send its requests yourself, set its `transport` property to a function like `fetch`; setting it before the script has loaded is fine.

With a content security policy, allow the script's origin in `script-src` and the checkpoint's in `connect-src`. It needs no inline styles, and it's on speaking terms with Trusted Types.

## 2. The server

```sh
npm install human-checkpoint
```

```js
import http from 'node:http';
import { createCheckpoint } from 'human-checkpoint';
import { nodeListener } from 'human-checkpoint/node';

const checkpoint = createCheckpoint({
  secret: process.env.CHECKPOINT_SECRET,
});
http.createServer(nodeListener(checkpoint.fetch)).listen(8787);
```

The secret needs at least 32 characters: `openssl rand -hex 32`. With Express, use `app.use('/checkpoint', nodeListener(checkpoint.fetch))` before `express.json()`. On Deno or Bun, `checkpoint.fetch` is the handler; cap the body size there yourself (256 KB is plenty), as `nodeListener` already does.

Used passes are remembered in memory, so run **one** server process for the checkpoint. That rules out Cloudflare Workers and other hosts that spread requests over many instances: there, a pass could work more than once.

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
