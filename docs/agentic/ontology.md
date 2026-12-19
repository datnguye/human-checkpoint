# Ontology

One set of words for the spec, the code and the page. The page uses the Term, code uses the Identifier.

| Term | Identifier | Definition |
|---|---|---|
| Checkpoint | `createCheckpoint` | The server part: gives challenges, judges shots, checks passes. |
| Widget | `HumanCheckpoint` | The `<human-checkpoint>` element a site puts in its form. |
| Visitor | — | Whoever is in front of the widget, human or agent. |
| Human | — | A person moving a pointer. |
| Agent | `agent` | Software moving a pointer, or calling the checkpoint directly. |
| Court | `court` | The playing field over the page: its width, the hoop and the ball. |
| Hoop | `hoop` | The target near the top. |
| Ball | `ball` | What the visitor pulls, at rest in the slingshot near the bottom. |
| Challenge | `challenge` | One signed court, with a time limit and a number of shots. |
| Pull | `pull` | The drag from the ball to where the visitor lets go. |
| Approach | `approach` | The pointer's way to the ball before the pull. |
| Trace | `trace` | The recorded approach and pull. |
| Flight | `fly` | The ball's path after the pull. |
| Shot | `shot` | One pull and its flight, sent to the checkpoint. |
| Outcome | `outcome` | Basket, miss, agent or expired. |
| Signal | `signals` | One fact about a trace that speaks for an agent. |
| Pass | `pass` | The signed, single-use proof that a human scored. |

## Retired terms

| Retired term | Use instead |
|---|---|
| Robot | Agent |
| Player | Visitor |
