# 0002. Make the widget a Web Component without a build

- Status: Accepted
- Date: 2026-12-19

## Context

The widget must work in any page: WordPress, React, a 2009 PHP form. A React or Vue widget would bring a runtime to pages that don't have it. Custom elements, shadow DOM, `<dialog>` and form-associated elements are in every current browser.

## Decision

- The widget is one custom element, `<human-checkpoint>`, in plain JavaScript modules with no dependencies and no build step. npm carries the source files as they are, and jsDelivr serves them from there. A GitHub release publishes to npm, with the tag as the version.
- Its styles are a constructed stylesheet in shadow DOM, so a content security policy without inline styles doesn't block them, and its elements are made without `innerHTML`, so Trusted Types don't either; neither side can break the other's.
- It's form-associated: the pass travels with the form like any other field.
- The game is drawn on one canvas inside a modal `<dialog>`, which gives the top layer, the focus trap and Escape for free.

## Consequences

One script tag and one element on any site. A strict content security policy must allow the script's origin and the checkpoint's. No frameworks, sprites or physics libraries.

## Revisit when

A browser the sites need lacks form-associated elements.
