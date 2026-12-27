# Design

## Context

The link `#nktl=<key>` keeps the key after `#`, and no server sees it. Messengers read the HTML of the address one time,
at the first paste, and keep the preview. WhatsApp needs a picture below 600 KB, at least 300 px wide.

The owner chose on 2026-12-27: picture B (map and profile, no numbers in the picture), the browser of the author draws it.

## Decisions

### The address is a path, `/r/<key>`

A path is the only part that a messenger sends. The key is the same as in `nktl=`, so there is no new identifier, and
an old link has the same track. `main.tsx` turns `/r/<key>` into `/#nktl=<key>` before all other steps; the rest of the
app does not know about the new form. The link has no `m=` and no `l=`: the map shows the full route, the reader keeps
the own basemap. Links to several tracks stay `#…nktl=`: there is no one name and no one picture.

### The browser of the author draws the picture

A server picture needs a headless browser (Cloudflare Browser Rendering, paid) or an own renderer. The browser of the
author has the map, the elevations and the style. The price: a person can send a wrong picture for the own link. The
limits that keep it harmless: the track must be in the storage, a JPEG only, 400 KB, 10 cards per minute from one
address, the first card stays. The name and the description of a track are already free text of the author.

A track without a card can get one from any person who has the key. The author's browser sends the card right after the
track, so this is possible only for old links and failed cards. It is accepted.

### Basemap of the picture

Always OpenFreeMap Outdoor (`Of`): its licence permits the copy with an attribution, and the tiles have CORS. Google,
Yandex or Strava tiles must not go into a stored picture. The attribution is in the picture.

### The clipboard does not wait long

The elevations and the map can be slow. The dialog «Share route» starts the drawing when it opens. After «Copy link»
the app waits for the drawing and the upload not more than 6 s together, then it gives the link. A card without a
picture has the name and the text; the picture can come later, the storage takes it one time.

### Storage

`cards/<key>.json` (name, text) and `cards/<key>.jpg` in the bucket `nakarte-tracks`. Not `customMetadata` of the
track: it is limited to 2 KB, and the track object must stay as it is.

### Function

`functions/r/[[path]].js` reads the two objects directly from R2. `HTMLRewriter` sets the values of the tags that the
page already has and escapes them. The page of a link has `X-Robots-Tag: noindex`: a private link must not get into a
search engine. The function has the same rate counter as `/tiles/`.

### Card of the site

The tags are in `web/index.html`, the common picture is `web/public/card.jpg`. A link without a card shows them, so the
function has no second set of texts.

## Risks

- A messenger keeps a preview without a picture if the picture is late. Mitigation: early drawing, 6 s of wait.
- WebGL off or a full GPU: no picture, the card has texts.
