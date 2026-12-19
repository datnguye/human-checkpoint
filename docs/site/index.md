---
title: Play
hide: [navigation, toc]
---

# Are you human? Prove it with a basket

Click the button, pull the ball back, let go. Agents can do the physics; it's the wobble they struggle with.

<div class="play">
<form id="demo" class="demo">
  <label>Email <input type="email" name="email" value="me@example.com" required></label>
  <human-checkpoint name="checkpoint" required><a href="install/#another-way-in">Can't drag? Your site's other way in goes here</a></human-checkpoint>
  <button class="md-button md-button--primary">Sign up</button>
  <output id="result"></output>
</form>
<section class="agents">
  <h2>Let an agent try</h2>
  <p>Each one knows the physics and never misses. It calls the checkpoint directly and claims to be a trusted mouse.</p>
  <p id="agents">
    <button class="md-button" data-agent="leap">Leap: press, jump, release</button>
    <button class="md-button" data-agent="ruler">Ruler: straight, even steps</button>
    <button class="md-button" data-agent="swan">Swan: a smooth curve</button>
  </p>
</section>
<section class="saw">
  <h2>What the checkpoint saw</h2>
  <p id="latest" role="status">No shots yet. Play, or send an agent.</p>
  <table id="log" hidden><thead><tr><th>Who</th><th>Outcome</th><th>What gave it away</th></tr></thead><tbody></tbody></table>
  <p><a href="how-it-works/">All the signals and their points</a></p>
</section>
</div>

!!! note "This page has no server"
    GitHub Pages only serves files, so here the real checkpoint runs inside your browser and your shots stay there. On your site it runs on your server, where visitors can't reach it.

<script type="module" src="demo/demo.js"></script>
