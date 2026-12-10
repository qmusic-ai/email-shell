# Changelog

## 1.2.0

- Gmail's forced dark mode (iOS, Android) no longer recolours the header's
  eyebrow and title. Gmail recolours text even inside the locked `#161310`
  band; the header's text is now wrapped in a screen-then-difference blend
  pair (`u + #body .gm-screen` / `.gm-diff`, Gmail only), which turns it back
  to its own colour, and the band carries a `linear-gradient` background image
  of its own colour, which Gmail leaves alone. The technique was checked by
  hand in Gmail on 2026-12-09 on a one-colour title.
- New export `keepColorOnDark(html)`: the same wrap, for light or coloured
  text on any other dark ground. Never use it on a light ground.
- Only the shell goldens change (the header and the new rules). Every
  component golden is byte-identical.
- The reference tests that pinned 1.0.0 to the hand-kept copies are removed,
  as planned for the first deliberate style change, with the golden writer's
  `--from-reference` mode.

## 1.1.0

- `eventDetailCard({ logoUrl, logoAlt })`: an image in the card's right-hand
  zone, where a rate would go. 110px wide, right-aligned, vertically centred;
  on a phone it drops under a hairline like the rate (it reuses the rate's
  cell, so the shell's CSS is unchanged). Ignored when `rate` is set. First
  user: gig-bot's artist-approval email, which shows the venue's ink logo
  there (Q Music App bd dgsr).
- No existing output changes: every 1.0.0 golden is byte-identical, so the
  reference tests stay.

## 1.0.0

First release. Extracted from the three hand-kept copies of the shell
(qmusic-events-portal `src/lib/email-shell.js` @ 3177b08, Q Music App
`supabase/functions/_shared/email-shell.ts` @ 1fa48c11, and gig-bot's subset).

- Renders byte-for-byte what those copies rendered. No visual change.
- A superset of both: the portal file's `scheduleCallLink`, `centeredText` and
  `centeredStatCard`, plus the Deno copy's `footerBlock({ note })`.
- TypeScript types for every component input.
