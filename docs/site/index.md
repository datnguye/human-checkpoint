---
title: Play
hide: [navigation, toc]
---

# Are you human? Prove it with a basket

Click the button, pull the ball back, let go. Agents can do the physics; it's the wobble they struggle with.

<form id="demo" class="demo">
  <label>Email <input type="email" name="email" value="me@example.com" required></label>
  <human-checkpoint name="checkpoint" required><a href="https://github.com/datnguye/human-checkpoint/issues">Can't drag? Another way in</a></human-checkpoint>
  <button class="md-button md-button--primary">Sign up</button>
  <output id="result"></output>
</form>

## Let an agent try

Each one knows the physics and never misses. It calls the checkpoint directly and claims to be a trusted mouse.

<p id="agents">
  <button class="md-button" data-agent="leap">Leap: press, jump, release</button>
  <button class="md-button" data-agent="ruler">Ruler: straight, even steps</button>
  <button class="md-button" data-agent="swan">Swan: a smooth curve</button>
</p>

## What the checkpoint saw

<table id="log"><thead><tr><th>Who</th><th>Outcome</th><th>Signals</th></tr></thead>
<tbody><tr><td colspan="3">No shots yet.</td></tr></tbody></table>

!!! note "This page has no server"
    GitHub Pages only serves files, so here the real checkpoint runs inside your browser and nothing leaves it. On your site it runs on your server, where visitors can't reach it.

<script type="module" src="demo/demo.js"></script>
