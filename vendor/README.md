# Vendored libraries

Every third-party library is vendored here — no runtime CDN links, so the game works offline.
The version is part of the folder name: a new version is a new URL, so a cache-first service
worker can never serve an old copy.

| Library | Version | Source | Licence |
|---|---|---|---|
| three | 0.187.0 | https://github.com/mrdoob/three.js (build/three.module.js + build/three.core.js) | MIT — `three-0.187.0/LICENSE` |
| qrcode-generator | 2.0.4 | https://github.com/kazuhikoarase/qrcode-generator (dist/qrcode.js) | MIT — `qrcode-generator-2.0.4/LICENSE` |
| @fontsource-variable/nunito | 5.3.0 | https://github.com/googlefonts/nunito (files/nunito-latin-wght-normal.woff2) | SIL OFL 1.1 — `nunito-5.3.0/LICENSE.txt` |

Check for newer versions with:

```bash
node tools/check-deps.mjs
```

`three` is loaded through the import map in `index.html`:

```html
<script type="importmap">{"imports":{"three":"./vendor/three-0.187.0/three.module.js"}}</script>
```

`qrcode-generator` is loaded lazily by `js/share.js` the first time the Share Game dialog opens.
