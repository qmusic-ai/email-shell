/**
 * @qmusic/email-shell: the Q Music transactional email shell, the warm light card
 * ("Family A" in Q Music App's EMAIL_STYLE_GUIDE.md).
 *
 * The one copy. The events portal (Cloudflare Worker), the Supabase edge
 * functions (Deno, via an npm: import) and gig-bot all render through this
 * package, so a style change is made here once, published, and reaches each repo
 * when that repo merges its Renovate bump. 1.0.0 renders byte-for-byte what the
 * three hand-kept copies rendered (qmusic-events-portal 3177b08, plus the Deno
 * copy's footerBlock `note`); test/golden pins that.
 *
 * One family for every gated notification: an off-white page (#f0eee9), a white
 * card, and a near-black (#161310) header band. The header is inline HTML
 * (eyebrow, two-tone title, glow logo) when `title` is given, or the legacy
 * FLATTENED PNG (logo + title baked together as pixels) when it is not. Either
 * way it rides a locked dark cell that Gmail's Android dark mode cannot recolor,
 * and the CSS locks below hold the rest of the surfaces (card, insets, CTA) light.
 *
 * Usage:
 *   renderEmailShell({
 *     subject, preheader,
 *     eyebrow: 'Artist Bids', title: 'Your bids are', accent: 'in.',
 *     body: [
 *       introBlock('Hi Jordan, ...'),
 *       eventDetailCard({ month:'JUL', day:'18', weekday:'SAT', title:'Jordan Lee', position:'The Ivy Room', time:'8:00 PM - 11:00 PM' }),
 *       noteBlock(`<strong>These bids expire in two weeks.</strong> Review them ...`),
 *       ctaButton({ href:'https://app.qmusic.co/?dltoken=...', label:'View Bids →' }),
 *       scheduleCallLink(),
 *       footerBlock(),
 *     ].join(''),
 *   })
 */

/** HTML-escape for safe interpolation into the template. */
export function esc(s: unknown): string {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const FONT = "'Poppins','Helvetica Neue',Helvetica,Arial,sans-serif";

// Header title/eyebrow stack: geometric, heavy fallbacks for the clients that
// strip the Poppins @font-face (Gmail). Apple Mail/Outlook.com get real Poppins;
// Gmail iOS -> Futura; Gmail Android -> the device sans (Roboto Black) @ wt 900.
const HEADER_FONT = "'Poppins',Futura,'Century Gothic','Trebuchet MS',Arial,sans-serif";
// White-with-dark-glow wordmark: reads on the dark band AND on Gmail's inverted
// light band (images aren't recolored). Hosted in the shared logos/email bucket.
const HEADER_LOGO = 'https://bptygbjvxxerlkhiputf.supabase.co/storage/v1/object/public/logos/email/qm-logo-glow.png';

// Palette — single source of truth, matches EMAIL_STYLE_GUIDE.md §1.
export const QM = {
  page: '#f0eee9',
  card: '#FFFEED',      // cream paper (2.0.0; was #ffffff)
  cardBorder: '#e6dcc4', // the paper card's 1px edge
  ink: '#161310',     // header band, CTA, the date card's colour when no venue colour is given
  bodyInk: '#1a1a1a',
  body: '#5f5a52',
  muted: '#9a948a',
  label: '#6f6a61',     // small caps labels on paper (weekday, rate label): darker than muted
  inset: '#F7F2DE',     // a shade deeper than the paper, so an inset never reads as a white box
  insetBorder: '#E6DCC4',
  cream: '#FFFEED',
  coralDark: '#c0392b', // links / accents on light
  coralRule: '#e2503f', // left-rule
  amber: '#FF9800',     // deadline status banner (brand AppColors.warning) — bright, pairs w/ dark ink
  urgent: '#ba0101',    // within-24h status banner + CTA — dark red, pairs w/ white text
  req: '#EA6A2E',       // Requirements band and outline (the app's Requirements orange)
  reqInk: '#0c0a08',    // text on the Requirements band
  reqNum: '#b4471a',    // Requirements row number
  reqLabel: '#8a3a14',  // Requirements row label
  reqRule: '#f0d2bf',   // Requirements row divider
} as const;

/* ----------------------------------------------------------------------------
 * Colour on paper. A venue's colour outlines its date card, so it has to read
 * on the cream card whatever the venue picked: pale ones (a light blue, a gold)
 * are darkened toward ink until they reach 4.5:1 against the paper.
 * -------------------------------------------------------------------------- */

function parseHex(hex: string | null | undefined): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec((hex ?? '').trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function toHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function toHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rr ? (gg - bb) / d + (gg < bb ? 6 : 0) : max === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4;
  return [h / 6, sat, l];
}

function fromHsl([h, sat, l]: [number, number, number]): [number, number, number] {
  if (sat === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
  const p = 2 * l - q;
  const ch = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [ch(h + 1 / 3) * 255, ch(h) * 255, ch(h - 1 / 3) * 255];
}

/**
 * A venue colour as it is drawn on the paper card: the colour itself when it
 * reaches 4.5:1 against the paper, else the same hue and saturation at a lower
 * lightness, stepped down until it does (so a pale blue stays a blue rather
 * than greying out). No colour, or one that isn't a hex, gives ink.
 */
export function paperInk(color?: string | null): string {
  const c = parseHex(color);
  if (!c) return QM.ink;
  const paper = parseHex(QM.card)!;
  if (contrast(c, paper) >= 4.5) return toHex(c);
  const [h, sat, l] = toHsl(c);
  for (let lt = l; lt >= 0; lt -= 0.01) {
    const v = fromHsl([h, sat, lt]);
    if (contrast(v, paper) >= 4.5) return toHex(v);
  }
  return QM.ink;
}

/** The filled tag's ground and text for a paper ink: a light tint of it, and
 * the ink taken halfway to near-black for the label. */
export function paperTag(inkHex: string): { fill: string; text: string } {
  const c = parseHex(inkHex) ?? parseHex(QM.ink)!;
  return {
    fill: toHex(mixRgb(c, parseHex(QM.card)!, 0.88)),
    text: toHex(mixRgb(c, parseHex(QM.reqInk)!, 0.5)),
  };
}

export interface ShellInput {
  /** The document <title>. */
  subject: string;
  /** Hidden inbox-preview line. */
  preheader: string;
  /** Bulleted kicker on the dark band (e.g. "Artist Bids"). */
  eyebrow?: string;
  /** Cream lead of the two-tone title. Giving a title selects the inline HTML header. */
  title?: string;
  /** Coloured accent word(s) of the title. */
  accent?: string;
  /** Accent/eyebrow colour on the dark band. Default #FF933B. */
  accentColor?: string;
  /** Render the coloured accent BEFORE the plain title ("**We've got it** from
   * here." rather than "Cover in **progress.**"). Default false. */
  accentFirst?: boolean;
  /** LEGACY flattened header PNG; used only when `title` is absent. */
  headerImageUrl?: string;
  /** Logo/img alt text. */
  headerAlt?: string;
  /** Pre-joined HTML from the component helpers below. */
  body: string;
}

/**
 * Keeps light or coloured text on a dark ground its own colour in Gmail's
 * forced dark mode (iOS and Android), which recolours text even inside a cell
 * whose background is locked. Wraps `html` (raw, trusted) in a screen-then-
 * difference blend pair; the rules that drive it (`u + #body .gm-screen`,
 * `.gm-diff`) live in the shell's <style> and match only inside Gmail. Use it
 * only on a dark ground: on a light one the blends would recolour the text.
 */
export function keepColorOnDark(html: string): string {
  return `<span class="gm-screen"><span class="gm-diff">${html}</span></span>`;
}

/** Render a complete email document. */
export function renderEmailShell({ subject, preheader, headerImageUrl, headerAlt, eyebrow, title, accent, accentColor, accentFirst, body }: ShellInput): string {
  const accentCol = accentColor || '#FF933B';
  const accentSpan = `<span style="color:${accentCol};font-weight:900">${esc(accent ?? '')}</span>`;
  // Title and accent share a line and wrap naturally when they must — the
  // colour already separates the two halves, so no forced phone-only break.
  const titleHtml = accent
    ? (accentFirst
        ? `${accentSpan} ${esc(title)}`
        : `${esc(title)} ${accentSpan}`)
    : esc(title);
  // Inline HTML header (band + eyebrow + two-tone title + glow logo) when a title
  // is given; otherwise the legacy baked-PNG header. The HTML header paints with
  // the body (no proxy-fetch flash) and the glow logo survives Gmail's inversion.
  const headerCell = title
    ? `<td class="qm-head qm-headpad" bgcolor="${QM.ink}" style="background-color:${QM.ink};background-image:linear-gradient(${QM.ink},${QM.ink});padding:30px 30px 28px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%">
                <tr>
                  <td class="qm-heyebrow" align="left" valign="middle" style="font-family:${HEADER_FONT};font-weight:700;font-size:12px;line-height:1;letter-spacing:2px;color:${accentCol};text-transform:uppercase">${keepColorOnDark(`&#8226;&nbsp;${esc(eyebrow)}`)}</td>
                  <td align="right" valign="middle"><img class="qm-hlogo" src="${HEADER_LOGO}" width="80" alt="${esc(headerAlt || 'Q Music')}" style="display:block;border:0;width:80px;height:auto"></td>
                </tr>
              </table>
              <div class="qm-htitle" style="margin-top:20px;font-family:${HEADER_FONT};font-weight:900;font-size:33px;line-height:1.14;letter-spacing:-0.6px;color:${QM.cream}">${keepColorOnDark(titleHtml)}</div>
            </td>`
    : `<td class="qm-head" bgcolor="${QM.ink}" style="background-color:${QM.ink};font-size:0;line-height:0">
              <img src="${esc(headerImageUrl)}" width="600" alt="${esc(headerAlt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;text-decoration:none">
            </td>`;
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
  <title>${esc(subject)}</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800;900&display=swap');
    :root { color-scheme: light; supported-color-schemes: light; }

    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
    u + #body a { color: inherit; text-decoration: none; }
    /* Gmail's forced dark mode (iOS, Android) recolours text even on the locked
       #161310 band. keepColorOnDark() wraps the header's text in this blend
       pair, which turns it back to its own colour. Gmail only (u + #body). */
    u + #body .gm-screen { background:#000; mix-blend-mode:screen; }
    u + #body .gm-diff { background:#000; mix-blend-mode:difference; }

    /* This email is LIGHT on purpose. The flattened header image rides a locked
       #161310 cell; these rules hold the remaining surfaces against forced-dark. */
    [data-ogsc] .qm-page { background-color:${QM.page} !important; }
    [data-ogsc] .qm-card { background-color:${QM.card} !important; }
    [data-ogsc] .qm-head { background-color:${QM.ink} !important; }
    [data-ogsc] .qm-inset{ background-color:${QM.inset} !important; }
    [data-ogsc] .qm-ink  { color:${QM.bodyInk} !important; }
    [data-ogsc] .qm-btn  { background-color:${QM.ink} !important; }
    [data-ogsc] .qm-btn a{ color:${QM.cream} !important; }
    /* Banners pair bg + text so dark-mode inversion can't strand them:
       bright amber -> dark ink; dark red -> white. Lock both bg AND text. */
    [data-ogsc] .qm-bann-amber { background-color:${QM.amber} !important; }
    [data-ogsc] .qm-bann-amber * { color:${QM.ink} !important; }
    [data-ogsc] .qm-bann-red   { background-color:${QM.urgent} !important; }
    [data-ogsc] .qm-bann-red * { color:#ffffff !important; }
    /* requirementsCard: the orange band and its label, locked together. */
    [data-ogsc] .qm-band { background-color:${QM.req} !important; }
    [data-ogsc] .qm-band p { color:${QM.reqInk} !important; }
    @media (prefers-color-scheme: dark) {
      .qm-page { background-color:${QM.page} !important; }
      .qm-card { background-color:${QM.card} !important; }
      .qm-head { background-color:${QM.ink} !important; }
      .qm-inset{ background-color:${QM.inset} !important; }
      .qm-bann-amber { background-color:${QM.amber} !important; }
      .qm-bann-amber * { color:${QM.ink} !important; }
      .qm-bann-red   { background-color:${QM.urgent} !important; }
      .qm-bann-red * { color:#ffffff !important; }
      .qm-band { background-color:${QM.req} !important; }
      .qm-band p { color:${QM.reqInk} !important; }
    }

    /* Phone tightening. Every rule here is mobile-only, so desktop rendering is
       byte-identical to before — the goal is purely to keep the CTA on the
       first screen (the header band + page gutter alone cost ~200px). */
    @media (max-width:600px) {
      .qm-htitle   { font-size:21px !important; letter-spacing:-0.3px !important; margin-top:12px !important; }
      .qm-heyebrow { font-size:10.5px !important; letter-spacing:1.4px !important; }
      .qm-headpad  { padding:16px 20px 15px !important; }
      .qm-hlogo    { width:56px !important; }
      .qm-shellpad { padding:16px 12px 28px !important; }
      .qm-pad   { padding-left:22px !important; padding-right:22px !important; }
      .qm-ctapad{ padding-top:16px !important; }
      .qm-datecell { width:64px !important; }
      .qm-datenum  { font-size:26px !important; }
      .qm-detailcell { display:block !important; width:100% !important; }
      .qm-ratecell { display:block !important; width:100% !important; text-align:right !important; padding:10px 0 0 0 !important; border-top:1px solid ${QM.insetBorder} !important; margin-top:12px !important; }
      .qm-time  { font-size:13.5px !important; }
      .qm-full  { display:none !important; }
      .qm-short { display:inline !important; }
      .qm-day   { font-size:34px !important; }
      .qm-desk  { display:none !important; }
    }
  </style>
</head>
<body id="body" class="qm-page" style="margin:0;padding:0;width:100%;background-color:${QM.page};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;font-family:${FONT}">

  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${QM.page};opacity:0">
    ${esc(preheader)}
    &zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;
  </div>

  <table role="presentation" class="qm-page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${QM.page}" style="background-color:${QM.page}">
    <tr>
      <td align="center" class="qm-shellpad" style="padding:36px 14px 44px">

        <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
        <table role="presentation" class="qm-card" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${QM.card}" style="background-color:${QM.card};border-radius:16px;overflow:hidden;max-width:600px;width:100%;border:1px solid ${QM.cardBorder}">

          <!-- HEADER : inline HTML (eyebrow + two-tone title + glow logo) when title given; legacy flattened PNG otherwise -->
          <tr>
            ${headerCell}
          </tr>

          ${body}

        </table>
        <!--[if mso]></td></tr></table><![endif]-->

      </td>
    </tr>
  </table>

</body>
</html>`;
}

/* ----------------------------------------------------------------------------
 * Body components — each returns a <tr>…</tr> (or group) for the card body.
 * Compose with [a, b, c].join('') and pass as `body`.
 * -------------------------------------------------------------------------- */

export interface StatusBannerInput {
  /** e.g. 'These bids expire in 3 days'. */
  text: string;
  /** amber = deadline approaching, red = imminent. */
  variant?: 'amber' | 'red';
  /** Leading HTML entity (raw), default a stopwatch. */
  glyph?: string;
}

/**
 * Full-bleed time-pressure strip, placed directly under the header (pass it as
 * the FIRST body component). Dark label on amber, white label on red.
 */
export function statusBanner({ text, variant = 'amber', glyph = '&#9201;' }: StatusBannerInput): string {
  const isRed = variant === 'red';
  const bg = isRed ? QM.urgent : QM.amber;
  const cls = isRed ? 'qm-bann-red' : 'qm-bann-amber';
  // Bright amber wants dark ink; dark red wants white. Either way bg+text are
  // a legible pair so dark-mode recolor can't produce dark-on-dark.
  const fg = isRed ? '#ffffff' : QM.ink;
  return `
          <tr>
            <td class="${cls}" bgcolor="${bg}" style="background-color:${bg};padding:11px 26px" align="center">
              <p style="margin:0;font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:${fg};font-family:${FONT}">${glyph}&nbsp; ${esc(text)}</p>
            </td>
          </tr>`;
}

/** Lead paragraph, addressed to the recipient. Pass plain text (escaped here). */
export function introBlock(text: string): string {
  return introBlockHtml(esc(text));
}

/**
 * Same as introBlock but `html` is interpolated raw, so callers can emphasize
 * a word (<strong>…</strong>). Only pass trusted/escaped content.
 */
export function introBlockHtml(html: string): string {
  return `
          <tr>
            <td class="qm-pad" style="padding:14px 26px 6px">
              <p style="margin:0;font-size:14.5px;line-height:1.6;color:${QM.body};font-family:${FONT}">${html}</p>
            </td>
          </tr>`;
}

export interface DetailInfoInput {
  /** Line 1, the identifier: client name for client/admin mail, venue for artist mail. */
  title: string;
  /** The venue's short name (locations.short_name, e.g. 'WeHo' for Soho House
   * West Hollywood). A phone shows it in place of a title long enough to wrap
   * there (SHORT_TITLE_FROM characters or more); desktop and any client that
   * ignores the shell's CSS show the full title. Ignored when empty or the same. */
  titleShort?: string | null;
  /** Line 2, the position (or event type, or venue) as a filled tag in the
   * venue's colour. Supplying this or a time selects the three-line house layout. */
  position?: string;
  /** Line 3, the times on their own line, e.g. '8:00 PM - 11:45 PM'. */
  time?: string;
  /** Pre-rendered time markup (raw, trusted). Wins over `time` when both are given. */
  timeHtml?: string;
  /** Legacy single second line, used only when there is no position or time. */
  subtitle?: string;
  /** Pre-built subtitle HTML (raw, trusted). Overrides `subtitle` when set. */
  subtitleHtml?: string;
  /** The venue's colour, a hex such as '#7A4110' (shifts.color /
   * locations.color). Drawn through paperInk(), so a pale colour is darkened
   * until it reads on the paper. Ink when absent. */
  color?: string | null;
}

/**
 * A title this long or longer wraps on a phone card (measured at 375 wide:
 * "Soho House Chicago", 18, wraps; 17 fits there but not on a 360 Android),
 * so a phone shows the venue's short name instead when it has one.
 */
export const SHORT_TITLE_FROM = 17;

/** The card's title, with the short name swapped in on a phone when the full one would wrap. */
function cardTitle(title: string, titleShort?: string | null): string {
  const short = (titleShort ?? '').trim();
  if (!short || short === title.trim() || title.trim().length < SHORT_TITLE_FROM) return esc(title);
  // The short name is hidden inline, so a client that drops the shell's <style>
  // (or Outlook, via mso-hide) shows only the full name; the phone rules swap them.
  return `<span class="qm-full">${esc(title)}</span><span class="qm-short" style="display:none;mso-hide:all">${esc(short)}</span>`;
}

/**
 * The text column of every date card: the venue (or client), then the position
 * as a filled tag in the venue's colour, then the times.
 *
 * One builder so a card cannot read differently depending on which email drew
 * it. The three-line form is the house style; the single-subtitle fallback
 * exists for callers whose second line is not a position at all (an invoice
 * number, a cancellation reason), which would read wrong as a tag.
 */
export function detailInfoCell({ title, titleShort, position, time, timeHtml, subtitle, subtitleHtml, color }: DetailInfoInput): string {
  const ink = paperInk(color);
  const tag = paperTag(ink);
  const location = `
                          <p class="qm-ink" style="margin:0;font-size:18px;font-weight:800;letter-spacing:-0.3px;line-height:1.2;color:${QM.bodyInk};font-family:${FONT}">${cardTitle(title, titleShort)}</p>`;
  const pos = (position ?? '').trim();
  const t = (time ?? '').trim();
  // Pre-rendered time markup, for callers that need part of the range emphasised
  // — the amendment emails colour the CHANGED token ("12:00 AM - <hl>3:00 AM</hl>"),
  // which is the entire point of those emails and cannot survive esc(). Trusted
  // HTML, and it wins over `time` when both are supplied.
  const tHtml = (timeHtml ?? '').trim();

  if (!pos && !t && !tHtml) {
    const sub = subtitleHtml ?? esc(subtitle ?? '');
    return `
                        <td valign="middle" style="padding-left:14px">${location}` +
      (sub
        ? `
                          <p style="margin:4px 0 0;line-height:1.3;font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:${QM.label};font-family:${FONT}">${sub}</p>`
        : '') + `
                        </td>`;
  }

  return `
                        <td valign="middle" style="padding-left:14px">${location}` +
    (pos
      ? `
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:5px"><tr><td bgcolor="${tag.fill}" style="background-color:${tag.fill};border:1.5px solid ${ink};border-radius:6px;padding:2px 7px;font-size:10.5px;font-weight:800;letter-spacing:1.1px;line-height:1.4;text-transform:uppercase;color:${tag.text};font-family:${FONT}">${esc(pos)}</td></tr></table>`
      : '') +
    (t || tHtml
      ? `
                          <p class="qm-ink qm-time" style="margin:6px 0 0;font-size:15px;font-weight:700;line-height:1.2;color:${QM.bodyInk};font-family:${FONT}">${tHtml || esc(t)}</p>`
      : '') + `
                        </td>`;
}

/**
 * The LATE strip across the bottom of a boxed date badge (Saam, 2026-09-30),
 * for a renderer that still draws its own badge. The shell's date card (2.0.0)
 * has no box; it marks a late-night set with paperLateTag instead. White on
 * coralDark is 5.4:1.
 */
export function lateBadgeRow(late: boolean | undefined, radius: number, fontSize: number): string {
  if (!late) return '';
  return `
                            <tr><td align="center" bgcolor="${QM.coralDark}" style="background-color:${QM.coralDark};padding:3px 4px 4px;border-radius:0 0 ${radius}px ${radius}px">
                              <p style="margin:0;font-size:${fontSize}px;font-weight:800;letter-spacing:1.6px;line-height:1.2;color:#ffffff;font-family:${FONT}">LATE</p>
                            </td></tr>`;
}

/**
 * The late-night mark under the date card's weekday: a small coralDark LATE
 * tag. The card names the service night (OCT 23 FRI); the tag says the set is
 * the late end of it. White on coralDark is 5.4:1.
 */
function paperLateTag(late: boolean | undefined): string {
  if (!late) return '';
  return `
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:5px auto 0"><tr><td bgcolor="${QM.coralDark}" style="background-color:${QM.coralDark};border-radius:5px;padding:2px 7px"><p style="margin:0;font-size:9.5px;font-weight:800;letter-spacing:1.6px;line-height:1.2;color:#ffffff;font-family:${FONT}">LATE</p></td></tr></table>`;
}

export interface DetailCardInput extends DetailInfoInput {
  /** e.g. 'JUL'. */
  month: string;
  /** e.g. '18'. */
  day: string;
  /** e.g. 'SAT'. */
  weekday: string;
  /** e.g. '2027'. REPLACES `weekday` under the day; the date column stays three
   * lines. Set only when the event is far enough out that a bare month/day
   * would be ambiguous (showEventYear in each repo). */
  year?: string;
  /** e.g. '$1,200' (omit for no rate zone). For artist emails this MUST be the
   * artist's own bid/payout, never the client-facing fee-inclusive price. */
  rate?: string;
  /** Small caps label over the rate, e.g. 'Performance Fee'. None by default. */
  rateLabel?: string;
  /** Rate zone styling. 'coral' is the accent; 'ink' is the default payout
   * look. The portal's Balance Due card is the only caller that overrides any
   * of these four. */
  rateColor?: 'ink' | 'coral';
  rateValign?: string;
  rateSize?: string;
  rateWidth?: string;
  /** Translucent diagonal stamp PNG laid behind the card (e.g. CANCELLED).
   * Degrades to no-op + struck date. */
  stampUrl?: string;
  /** Strike through the date number (pairs with a stamp). */
  struck?: boolean;
  /** Optional full-width caution line under the row, inside the card (raw HTML,
   * trusted), e.g. the weather-dependent note. */
  footnoteHtml?: string;
  /** A late-night set (starts 12:00-4:59 AM, filed under the night before):
   * draws the LATE tag under the weekday. */
  late?: boolean;
  /** An image (a venue logo, say) in the right-hand zone where a rate would
   * go: 110px wide, right-aligned, vertically centred, and on a phone it drops
   * under a hairline like the rate does. Pass a version drawn for a light
   * ground: the card is paper. Ignored when `rate` is set; the rate zone
   * holds one thing. */
  logoUrl?: string;
  /** Alt text for `logoUrl`, e.g. the venue name. */
  logoAlt?: string;
}

/**
 * The date card (2.0.0, "7b paper"): no fill, a 3px outline in the venue's
 * colour, a date column (month and divider in that colour, the day large in
 * ink, the weekday under it), the detailInfoCell text column, and an optional
 * rate (or logo) pinned right. On a phone the rate drops to its own
 * right-aligned line under a hairline.
 */
export function eventDetailCard({ month, day, weekday, year, title, titleShort, subtitle, subtitleHtml, rate, rateLabel, rateColor = 'ink', rateValign = 'middle', rateSize = '22px', rateWidth = '96', stampUrl, struck, footnoteHtml, position, time, timeHtml, late, logoUrl, logoAlt, color }: DetailCardInput): string {
  const ink = paperInk(color);
  const dayStyle = `margin:0;font-size:40px;font-weight:800;line-height:1;color:${QM.ink};font-family:${FONT}` +
    (struck ? `;text-decoration:line-through;text-decoration-color:${QM.coralDark};text-decoration-thickness:3px` : '');
  // Rate zone styling. 'coral' is the accent (drop qm-ink so Outlook dark mode
  // doesn't force it back to ink); 'ink' is the default payout look.
  const rateHex = rateColor === 'coral' ? QM.coralDark : QM.bodyInk;
  const rateClass = rateColor === 'coral' ? '' : 'qm-ink';
  // The line under the day: the weekday normally, the YEAR in its place for
  // events far enough out that a bare "FEB 14" would be read as the coming
  // February (see showEventYear). A swap rather than a fourth line: past the
  // horizon the year is the more load-bearing of the two. In the venue's
  // colour, so it brackets the day with the month and actually gets read.
  const tail = year || weekday;
  const tailStyle = year
    ? `margin:3px 0 0;font-size:11px;font-weight:800;letter-spacing:1.3px;color:${ink};font-family:${FONT}`
    : `margin:3px 0 0;font-size:11px;font-weight:700;letter-spacing:1.3px;color:${QM.label};font-family:${FONT}`;
  const dateCol = `
                        <td class="qm-datecol" width="64" valign="middle" align="center" style="width:64px;padding-right:14px;border-right:2px solid ${ink}">
                          <p style="margin:0;font-size:12.5px;font-weight:800;letter-spacing:1.8px;color:${ink};font-family:${FONT}">${esc(month)}</p>
                          <p class="qm-day qm-ink" style="${dayStyle}">${esc(day)}</p>
                          <p style="${tailStyle}">${esc(tail)}</p>${paperLateTag(late)}
                        </td>`;
  const info = detailInfoCell({ title, titleShort, position, time, timeHtml, subtitle, subtitleHtml, color });

  // No rate or logo -> the date column and text column. Rate (or, failing
  // that, a logo) -> wrap those in qm-detailcell and pin the side zone in
  // qm-ratecell, which stacks under a hairline on a phone (shell CSS).
  const logo = (logoUrl ?? '').trim();
  const label = (rateLabel ?? '').trim();
  const row = rate
    ? `
                      <tr>
                        <td class="qm-detailcell" valign="middle">
                          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${dateCol}${info}</tr></table>
                        </td>
                        <td class="qm-ratecell" valign="${rateValign}" align="right" width="${rateWidth}" style="width:${rateWidth}px;padding-left:10px">` +
      (label
        ? `
                          <p style="margin:0 0 3px;font-size:10px;font-weight:800;letter-spacing:1.2px;line-height:1.3;text-transform:uppercase;color:${QM.label};font-family:${FONT}">${esc(label)}</p>`
        : '') + `
                          <p class="${rateClass}" style="margin:0;font-size:${rateSize};font-weight:800;letter-spacing:-0.4px;line-height:1;white-space:nowrap;color:${rateHex};font-family:${FONT}">${esc(rate)}</p>
                        </td>
                      </tr>`
    : logo
    ? `
                      <tr>
                        <td class="qm-detailcell" valign="middle">
                          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${dateCol}${info}</tr></table>
                        </td>
                        <td class="qm-ratecell" valign="middle" align="right" width="110" style="width:110px;padding-left:12px">
                          <img src="${esc(logo)}" width="110" alt="${esc(logoAlt ?? '')}" style="display:inline-block;width:110px;max-width:110px;height:auto;border:0;outline:none;text-decoration:none">
                        </td>
                      </tr>`
    : `
                      <tr>${dateCol}${info}</tr>`;

  // Stamp rides as a no-repeat centered background on the card's cell so the
  // date/venue text sits on top. Clients that drop background-images (older
  // Outlook) still get the struck-through date: the meaning survives.
  const stampBg = stampUrl
    ? `;background-image:url(${esc(stampUrl)});background-repeat:no-repeat;background-position:center center;background-size:contain`
    : '';
  // Optional caution footnote row (weather note) spanning the card's columns.
  const footnote = footnoteHtml
    ? `
                      <tr>
                        <td colspan="2" style="padding:12px 0 0">
                          <p style="margin:0;font-size:12.5px;font-weight:600;line-height:1.45;color:${QM.coralDark};font-family:${FONT}">${footnoteHtml}</p>
                        </td>
                      </tr>`
    : '';
  return `
          <tr>
            <td class="qm-pad" style="padding:14px 26px 0">
              <table role="presentation" class="qm-datecard" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:3px solid ${ink};border-radius:14px">
                <tr>
                  <td style="padding:12px 14px${stampBg}">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${row}${footnote}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
}

export interface RequirementItem {
  /** e.g. 'DJ Format', 'Load In / Soundcheck'. Rendered as given. */
  label: string;
  /** e.g. 'CDJ', '9:00 PM'. */
  value: string;
  /** A lighter aside after the value, e.g. '(1 hour before the start)'.
   * Hidden on a phone, so the row stays one line. */
  detail?: string;
}

/**
 * The Requirements card (2.0.0, "7b paper"; the app's RequirementsCard on
 * paper): a 3px orange outline, an orange band with the title and the count,
 * then one numbered row per requirement. Rows with no label or value are
 * dropped; with none left it renders nothing. The band and its text are
 * locked together against dark-mode recolouring (.qm-band).
 */
export function requirementsCard(items: RequirementItem[] | undefined, { title = 'Requirements' }: { title?: string } = {}): string {
  const rows = (items ?? []).filter((r) => r && (r.label ?? '').trim() && (r.value ?? '').trim());
  if (!rows.length) return '';
  const cell = (last: boolean) => `padding:6px 0;${last ? '' : `border-bottom:1px solid ${QM.reqRule};`}`;
  const body = rows.map((r, i) => {
    const last = i === rows.length - 1;
    const detail = (r.detail ?? '').trim();
    return `
                      <tr>
                        <td width="22" valign="top" style="width:22px;${cell(last)}font-size:12px;font-weight:800;line-height:1.55;color:${QM.reqNum};font-family:${FONT}">${i + 1}</td>
                        <td valign="top" style="${cell(last)}padding-right:12px;white-space:nowrap;font-size:13px;font-weight:800;line-height:1.45;color:${QM.reqLabel};font-family:${FONT}">${esc(r.label.trim())}</td>
                        <td class="qm-ink" valign="top" style="${cell(last)}font-size:14px;font-weight:600;line-height:1.4;color:${QM.bodyInk};font-family:${FONT}">${esc(r.value.trim())}${detail ? `<span class="qm-desk" style="font-weight:400;font-size:12.5px;color:${QM.body}"> ${esc(detail)}</span>` : ''}</td>
                      </tr>`;
  }).join('');
  return `
          <tr>
            <td class="qm-pad" style="padding:14px 26px 0">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:3px solid ${QM.req};border-radius:14px;overflow:hidden">
                <tr>
                  <td class="qm-band" bgcolor="${QM.req}" style="background-color:${QM.req};padding:6px 14px">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
                      <td><p style="margin:0;font-size:12px;font-weight:800;letter-spacing:1.4px;line-height:1.5;text-transform:uppercase;color:${QM.reqInk};font-family:${FONT}">${esc(title)}</p></td>
                      <td align="right"><p style="margin:0;font-size:12px;font-weight:800;line-height:1.5;color:${QM.reqInk};font-family:${FONT}">${rows.length}</p></td>
                    </tr></table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:2px 14px 4px">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
}

/**
 * Coral left-rule callout. `html` is interpolated raw so callers can pass
 * <strong>…</strong> — only pass trusted/escaped content. Optional `signoff`
 * adds a small right-aligned italic "- Name" line inside the same callout
 * (hyphen, never an em dash).
 */
export function noteBlock(html: string, signoff?: string): string {
  const sign = signoff
    ? `
                    <p style="margin:9px 0 0;font-size:12.5px;font-style:italic;text-align:right;color:${QM.muted};font-family:${FONT}">- ${esc(signoff)}</p>`
    : '';
  return `
          <tr>
            <td class="qm-pad" style="padding:16px 26px 0">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="3" bgcolor="${QM.coralRule}" style="width:3px;background-color:${QM.coralRule};border-radius:3px"></td>
                  <td style="padding-left:14px">
                    <p class="qm-ink" style="margin:0;font-size:14px;font-weight:500;line-height:1.55;color:#3f3a33;font-family:${FONT}">${html}</p>${sign}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
}

export interface CtaInput {
  href: string;
  label: string;
  /** Cell colour; default ink. Pass QM.urgent for within-24h, etc. */
  bg?: string;
}

/** Single bulletproof CTA. The whole cell is the hit target. */
export function ctaButton({ href, label, bg = QM.ink }: CtaInput): string {
  return `
          <tr>
            <td class="qm-pad qm-ctapad" style="padding:24px 26px 4px">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%">
                <tr>
                  <td class="qm-btn" bgcolor="${bg}" style="background-color:${bg};border-radius:12px" align="center">
                    <a href="${esc(href)}" style="display:block;padding:15px 24px;font-size:15px;font-weight:700;letter-spacing:0.2px;color:${QM.cream};text-decoration:none;font-family:${FONT}">${esc(label)}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
}

export interface SecondaryLinkInput {
  /** Muted lead sentence. */
  lead: string;
  /** The link text. */
  label: string;
  href: string;
}

/**
 * A subtle centered secondary action: lead text plus a coral text link, never a
 * button. Use under the primary CTA for the "or do this instead" path
 * (decline, talk to us, etc.).
 */
export function secondaryLink({ lead, label, href }: SecondaryLinkInput): string {
  return `
          <tr>
            <td class="qm-pad" style="padding:14px 26px 0;text-align:center">
              <p style="margin:0;font-size:13px;line-height:1.5;color:${QM.muted};font-family:${FONT}">${esc(lead)} <a href="${esc(href)}" style="color:${QM.coralDark};text-decoration:none;font-weight:600">${esc(label)}</a></p>
            </td>
          </tr>`;
}

/** The subtle "Schedule a call" secondary — a text link, never a button. */
export function scheduleCallLink({
  href = 'https://calendly.com/qmusic/30min',
  lead = 'Prefer to talk it through?',
  label = 'Schedule a call →',
}: Partial<SecondaryLinkInput> = {}): string {
  return secondaryLink({ lead, label, href });
}

/* ----------------------------------------------------------------------------
 * Result-page components — for browser confirmation pages (e.g. the bid
 * extension accept/decline landing). renderEmailShell doubles as the page
 * shell; these are the centered body pieces.
 * -------------------------------------------------------------------------- */

/** Centered body paragraph. `html` is raw (pass trusted/escaped content). */
export function centeredText(html: string): string {
  return `
          <tr>
            <td class="qm-pad" style="padding:22px 26px 6px;text-align:center">
              <p style="margin:0;font-size:14.5px;line-height:1.6;color:${QM.body};font-family:${FONT}">${html}</p>
            </td>
          </tr>`;
}

/** Centered inset stat card: small uppercase label over a large value. */
export function centeredStatCard({ label, value }: { label: string; value: string }): string {
  return `
          <tr>
            <td class="qm-pad" style="padding:22px 26px 0">
              <table role="presentation" class="qm-inset" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${QM.inset}" style="background-color:${QM.inset};border:1px solid ${QM.insetBorder};border-radius:14px">
                <tr>
                  <td align="center" style="padding:26px 24px">
                    <p style="margin:0 0 5px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${QM.muted};font-family:${FONT}">${esc(label)}</p>
                    <p class="qm-ink" style="margin:0;font-size:23px;font-weight:800;color:${QM.bodyInk};font-family:${FONT}">${esc(value)}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`;
}

export interface FooterInput {
  /** Support address for the mailto. Default support@qmusic.co. */
  email?: string;
  /** Renders a "📅 Subscribe to your Q Music Calendar" link line above the
   * "Questions?" line. */
  calendarUrl?: string | null;
  /** One trailing sentence appended to the Questions line, for a renderer with a
   * short caveat that belongs with the sign-off rather than floating as its own
   * block (the payment receipt's ePayment timing, say). */
  note?: string;
}

/** Standard sign-off: the support mailto, plus the optional calendar line and note. */
export function footerBlock({ email = 'support@qmusic.co', calendarUrl, note }: FooterInput = {}): string {
  const cal = (calendarUrl ?? '').trim()
    ? `<p style="margin:0 0 8px;font-size:12px;line-height:1.55;color:${QM.muted};font-family:${FONT}">📅 <a href="${esc(calendarUrl)}" style="color:${QM.coralDark};text-decoration:none;font-weight:600">Subscribe to your Q Music Calendar</a></p>
              `
    : '';
  return `
          <tr>
            <td class="qm-pad" style="padding:18px 26px 28px">
              ${cal}<p style="margin:0;font-size:12px;line-height:1.55;color:${QM.muted};font-family:${FONT}">Questions? Reach the team at <a href="mailto:${esc(email)}" style="color:${QM.coralDark};text-decoration:none;font-weight:600">${esc(email)}</a>.${(note ?? '').trim() ? ` ${esc(note!.trim())}` : ''}</p>
            </td>
          </tr>`;
}
