# Plain tools

Small, quiet web tools. Plain HTML, CSS and JavaScript: no build step.

`index.html` is the landing page that lists every tool. Tools so far: **time converter** (24-hour and 12-hour, either way), at `tools/time-converter/index.html` (its gear button hides Current time, Swap, Copy or the 12-hour to 24-hour direction; the choice is saved on the visitor's device, and Swap needs both directions); and **currency converter** (any pair, USD to INR to start, and a visitor can save their own starting pair on their device), at `tools/currency-converter/index.html` with `js/currency.js`.

The currency converter reads rates from [Frankfurter](https://frankfurter.dev/) in the visitor's browser: no key. It fetches one table of rates against USD and works out each pair on the device, so neither the amount nor the chosen currencies are sent. These are reference rates, not live market prices.

## Publish on GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository, open Settings, then Pages. Under Build and deployment choose "Deploy from a branch", pick `main` and the `/ (root)` folder, and save.
3. The site appears at `https://<your-name>.github.io/<repository>/`.

All paths are relative, so it works under any repository name.

## Install as an app

`manifest.webmanifest` and the icons in `assets/` let a phone or computer install the site: in Chrome, open the menu and choose "Add to Home screen", then "Install"; in Safari on iPhone, use Share, then "Add to Home Screen". There is no offline support, so the app needs a connection to load. A new tool needs the same three `<head>` lines as the others, which copying a tool folder keeps.

## Add another tool later

1. Copy `tools/time-converter/` to a new folder, for example `tools/word-count/`, and change its content.
2. Keep the shared stylesheet (`../../css/style.css`) and reuse the classes: `.container`, `.entry`, `.entry__head`, `.field`, `.foot-keys`, `.btn`.
3. Put the tool's own script in `js/` and point the page's `<script>` at it. Keep the `js/keyboard.js` script and the `interactive-widget=resizes-content` viewport setting, so the card stays visible when a phone keyboard opens.
4. In the root `index.html`, copy the `<li>` inside the `shelf` list and change its link, name and line.

## Design notes

Theme: Furrow (Hallmark safe edition): warm manila paper, near-black ink rules, a notebook card for each tool, tangerine kept for the dot, the focused input and the glow (the chosen direction is ringed in ink), Red Hat Display, Text and Mono. Light only. Tangerine is a fill with ink on it, never a text colour. The theme's survey map is left out. Each page has a soft tangerine glow (`main--glow` on its `<main>`). No photographs. Fonts load from Google Fonts.

The home page closes with "made with care by Maple Desk Digital", where "made" is the brand's note logo (`assets/made-note.svg`, a trimmed web copy in the brand's own colours). The line is set in Manrope, the brand typeface, with the name in lowercase ExtraBold.
