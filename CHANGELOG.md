# Changelog

## 2.0.0

The paper look (7b), reviewed email by email in the gallery before release
(Saam, 2026-12-09 to 12-11). 1.2.0 was never published; its change is part of
this release. Every shell golden changes, so every email changes when a repo
takes this version.

- **Paper.** `QM.card` is cream paper (`#FFFEED`) inside a 1px `#e6dcc4` edge;
  insets take a deeper paper tone (`#F7F2DE`).
- **One header for every email.** The eyebrow (optional) and the glow logo on
  one row, then the two-tone title. It is drawn at its phone size and grows
  above 600px, so a client that ignores media queries shows the compact one.
  The header's text keeps its colours in Gmail's forced dark mode (from 1.2.0:
  the screen-then-difference blend pair, and a band painted with a gradient of
  its own colour). New export `keepColorOnDark(html)` for light text on any
  other dark ground.
- **Date card.** No fill and a 3px outline in the venue's colour (new `color`
  input, through `paperInk`, which darkens a pale colour until it reads on
  paper); the month and divider in that colour; the position as a filled tag
  (`paperTag`); a LATE tag under the weekday. New inputs: `titleShort` (a
  title of `SHORT_TITLE_FROM` (17) characters or more shows the venue's short
  name on a phone), `rateLabel`, `rateInline` and `rateBar` (the fee beside the
  venue and position, or in a bar across the card's foot), `outline` (a state
  colour for the outline), `topBar` and `bottomRowHtml` (the offsite bar and
  address row), `asideHtml`. The time line is 13.5px on a phone.
- **New components:** `requirementsCard` (orange outline and band, numbered
  rows), `ledgerCard` and `ledgerLink` (label and value rows in a 2px ink box),
  `infoCard` (paragraphs in the same box), `paperNote` (a 1.5px outline, no left
  bar; `tone: 'red'` adds a faint red wash), `greetingLine` (a quiet one-line
  greeting under the header).
- **Changed components:** `noteBlock` is the outlined paper note (it was a coral
  left rule); `centeredStatCard` is the ledger's bordered box with no fill.
- **Tests.** Cases for every new component and input; the 1.0.0 reference tests
  go, as planned for the first deliberate style change, with the golden
  writer's `--from-reference` mode.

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
