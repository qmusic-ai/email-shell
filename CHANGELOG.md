# Changelog

## 2.2.0

- **`leadHtml`** on `footerBlock`: a line of its own directly above the
  "Questions?" line (under the calendar line when both show), as raw, trusted
  HTML, in the footer's type. For a line that carries a small inline mark: the
  24-hour reminder's "Weather-dependent gig. We'll reach out if there's a
  change." is led by the rain cloud (Saam, 2026-12-14 and 12-15). Without it
  every footer is byte-for-byte as in 2.1.0.
- Goldens: two new cases (`footer-lead-html`, `footer-lead-html-blank`).
  Nothing else changes.

## 2.1.0

- **`tagMarkHtml`** on `eventDetailCard` and `detailInfoCell`: a small mark
  right after the position tag, in a cell of its own, centred on the tag, so a
  position that wraps keeps it beside it. For something that belongs to the
  position: the gig offer marks a weather-dependent position with a small
  outline rain cloud there (Saam, 2026-12-13). Raw, trusted HTML; drawn only
  when there is a position. Without it every card is byte-for-byte as in
  2.0.2.
- Goldens: two new cases (`card-tag-mark`, `card-tag-mark-no-position`).
  Nothing else changes.

## 2.0.2

- **The header's logo is 56px wide on a phone**, as in 1.1.0 (it was 42px
  in 2.0.0 and 2.0.1; 80px above 600px is unchanged). In Gmail's dark mode on
  the iPhone the header band turns light and the glow logo, which Gmail
  doesn't recolour, is faint there; at 42px it was fainter than last week's
  emails (Saam, 2026-12-12). The eyebrow row is a little taller; nothing else
  moves.
- 2.0.1 was tagged but never published; 2.0.2 carries it.
- Goldens: the seven `shell-*` goldens (the logo's width). Nothing else.

## 2.0.1

Gmail's forced dark mode on the iPhone drew 2.0.0's header in the wrong
colours: the orange eyebrow and accent came out blue and the cream title
lavender (Saam's test send, 2026-12-12). The 1.2.0 blend pair that 2.0.0
took in round-trips only greys, and its check (2026-12-09) used a one-colour
title. This release goes back to what 1.1.0 did, which drew every email sent
until 2026-12-11 correctly in Gmail dark mode: let Gmail recolour the whole
email.

- **Header:** no blend wrap and no gradient on the band, as in 1.1.0. The
  2.0.0 layout (eyebrow and logo on one row, the compact title) is unchanged.
- **White card again** (Saam, 2026-12-12). `QM.card` is `#ffffff` and the
  inset `#faf9f6` (edge `#ebe8e2`), as in 1.1.0; the card's edge is a neutral
  `#e2dfd9`. Gmail's dark mode keeps a colour's hue as it darkens it, so the
  cream paper came out olive there, where 1.1.0's white came out grey. The
  2.0.0 layout is unchanged. Venue colours (`paperInk`) and tag grounds
  (`paperTag`) are worked out against the white card, so pale ones shift
  slightly, and the tag grounds turn from a cream tint to a grey one.
- **The blend rules** (`u + #body .gm-screen`, `.gm-diff`) are gone from the
  shell's `<style>`.
- **`keepColorOnDark(html)`** is deprecated and returns `html` unchanged. No
  repo calls it; it stays exported so a 2.0.0 caller still builds.
- **The red paper note** (`paperNote(html, { tone: 'red' })`, "Do not send a
  sub." on the booking confirmation and the 24-hour reminder) is a flat
  `#fdf1ee` wash instead of a gradient fading into the card. Gmail darkens a
  background colour and lightens the text on it but leaves a background image
  alone, so in dark mode the note's text would have gone pale on a pale pink
  ground.
- Goldens: every golden that draws the card, the inset, a date card or a tag
  changes colour only; the seven `shell-*` goldens also lose the header's wrap
  and the blend rules. No layout or copy changes.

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
