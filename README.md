# Foof

Foof is an English-language encyclopedia of sighthounds, published at [sip-coder.github.io/foof](https://sip-coder.github.io/foof/). It covers FCI Group 10, the provisional Kazakh Tazy, primitive hunters that are conventionally discussed with sighthounds, regional landraces, historical types, and sighthound crosses. Long-form articles are written where the record is solid. Other breeds have a structured short entry and are labeled as such on the page.

## Run

```bash
npm install
npm run dev
```

The dev server listens on `0.0.0.0:4321`.

```bash
npm run build       # static site in dist/ (defaults to the /foof project site)
npm run preview     # serve dist/
npm run check:images
BASE=/foof npm run check:base
```

`SITE` and `BASE` configure the build. Defaults are `https://sip-coder.github.io` and `/foof`, which is what GitHub Pages serves. Local preview is then `http://127.0.0.1:4321/foof/`.

## What’s in the site

- Home, breed index (search plus kind and region filters), one page per breed
- About sighthounds: shape, double-suspension gallop, vision, bloodwork, history, coursing and racing, why the kennel-club lists disagree
- Culture: Egypt, the desert and the hawk, Arrian, medieval greyhounds, Ireland, Britain, the Russian hunt, Central Asia, Iberia, modern tracks
- Lurchers, longdogs, staghounds, and the modern feathered breeds
- Rescue directory, filterable by breed, country, and US state, fed by `src/data/rescues.json`

Photographs are files in `public/images/breeds/`, downloaded from Wikimedia Commons. Each figure shows the author, license, and a link to the file page. A breed with no acceptable license has an explicit empty frame instead of a guessed URL.

## Greyhound scream

The Greyhound page explains the greyhound scream of death and includes a player control that does not autoplay. The button is disabled. A search of Wikimedia Commons and Freesound did not turn up a Greyhound scream under CC0 or CC BY. Clips that were the wrong breed, or only CC BY-NC, were not used. Drop a licensed file at `public/audio/greyhound-scream.mp3`, credit it in `src/components/Gsod.astro`, and enable the control.

## Rescues

`src/data/rescues.json` is the list. Fields: `name`, `url`, `country`, `states` (US only), `area`, `breeds`, `generalSighthound`, `summary`, `lastVerified`. Breed pages read that file. Add a group only after its own site loads and clearly says it rehomes that breed. Re-check links when you edit the file and set `lastVerified` to that day.

## Deploy

The live site is the GitHub Pages project URL: `https://sip-coder.github.io/foof/`.

The Pages workflow sets `SITE=https://sip-coder.github.io` and `BASE=/foof`, builds `dist/`, and deploys it. There is no `CNAME` file. Internal links, photographs, and the favicon are prefixed with that base.

A custom domain is optional and not set up. If one is added later, point DNS at GitHub Pages, set the domain in the repository Pages settings, set `SITE` to `https://that-domain` and `BASE` to `/`, and add `public/CNAME` containing only that hostname. Do not add a CNAME before DNS resolves, or Pages will send visitors to a name that does not answer.

## Article status

Long-form: Afghan Hound, Azawakh, Basenji, Borzoi, Chart Polski, Cirneco dell'Etna, Galgo Español, Greyhound, Ibizan Hound, Irish Wolfhound, Italian Greyhound, Kazakh Tazy, Longdog, Lurcher, Magyar Agár, Pharaoh Hound, Saluki, Scottish Deerhound, Silken Windhound, Sloughi, Whippet.

Short entries, still needing a full article: American Staghound, Bakhmull, Banjara Hound, Chippiparai, Hortaya Borzaya (this page also covers the name Chortai), Kaikadi, Kangaroo Hound, Kanni, Kombai, Kritikos Lagonikos, Levriero Sardo, Mahratta Greyhound, Mudhol Hound, Old Croatian Sighthound, Patagonian Greyhound, Peruvian Inca Orchid, Podenco Andaluz, Podenco Canario, Portuguese Podengo, Rajapalayam, Rampur Greyhound, Rhodesian Ridgeback, Sarail Hound, Silken Windsprite, Taigan, Tesem, Thai Ridgeback, Xigou.

Chortai is not a second page. It is a transliteration of Hortaya Borzaya. Caravan Hound and Pashmi are aliases on the Mudhol page. The Maneto is mentioned on the Podenco Andaluz page and is not treated as its own sighthound.
