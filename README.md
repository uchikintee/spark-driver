# Driver Kit

This is a portable edition of the shopping and delivery web app. The project brief is in **GROK-BRIEF.md**. It separates the desired product experience from what runs in this folder today.

## Start

Use Node.js 22.13 or later. Open a terminal in the folder containing `server.mjs`. No package install or compilation is required.

```sh
node --test
node server.mjs
```

Open **http://127.0.0.1:4178/** on the same computer. Stop the server with Ctrl+C. For a different port, set PORT in the environment. Opening the HTML directly from Files will skip the server routes and break root-relative paths.

For a quick check, press Continue, open the basket, select Add iPad, add one unit and review the order. The default store has a dated tax estimate. The iPad uses a reference price. Saving the list writes to the current browser. Reopen it from the Orders tab. Use Scan & add for a new barcode or choose a shopping trip to match requested items. The camera requires a secure origin such as localhost or HTTPS plus camera permission. The app also accepts a barcode photo and manual entry.

## Live product lookup

The project starts without a key. The bundled catalog has a few reviewed product identities and no live price feed. Search by name, UPC/EAN and Walmart item ID or link uses the optional server adapter. Prices and coverage depend on the returned listings. The store directory contains 4,803 public store records and is a snapshot. It cannot confirm local inventory.

To activate BlueCart, copy `.env.example` to a private `.env` on your server and supply your own `BLUECART_API_KEY`. Keep that file out of version control, prompts and client assets. Start the configured local server with the command below.

```sh
node --env-file=.env server.mjs
```

The adapter caches quotes for five minutes and caps requests at 20 per hour per process. Online prices can differ from a local pickup quote. Keep all credentials in the server environment.

## Project map

| File or folder | Purpose |
| --- | --- |
| public/index.html | Mobile web app entry point |
| public/assets/workspace.js | Offers, trips, baskets, captured codes, serials, checkout review and saved summaries |
| public/assets/driver-account.js | Local profile and square photo editor |
| public/assets/driver-gestures.js | Swipe actions and bottom sheets |
| public/assets/scanner.js | Camera, photo and manual barcode input |
| public/assets/catalog.js and catalog-data.js | Search, match, quote eligibility and automatic additions |
| public/assets/ipad-orders.js | Starting product variant, reference order price and serial requirement |
| public/assets/stores.js and walmart-stores.json | Store selection and directory |
| public/assets/order-tax.js | Estimated tax and saved calculation details |
| public/manifest.webmanifest and public/icons/ | Home Screen settings and editable icon artwork |
| server.mjs and lib/ | Local HTTP host and optional BlueCart lookup adapter |
| tests/ | Node test suite with local fixtures and mocked integrations |

## Porting and deployment

The source was adapted from revision `c7b46f9f` for use outside the original hosting account. The portable edition uses Driver Kit branding, a local profile, an empty initial earnings history and a saved shopping summary. The original hosted app and private data are separate. This archive contains no sessions, actual driver profiles, order database, payment connections or retailer-issued credentials.

For a phone build, serve the contents of `public/` at the root of a private HTTPS origin. Provide the same-origin GET endpoints `/api/catalog/lookup` and `/api/catalog/search` by calling `handleCatalog(request)` in `lib/catalog-routes.mjs` with a Web Request. The bundled server is for local development and only listens on loopback. Use an authenticated host with usage limits before putting live catalog access online. The web app can be installed from Safari using Share and Add to Home Screen.

The profile, trip, saved lists and store choice use browser storage. Clearing site data removes them. An installed web app can have separate storage from Safari. Shared accounts and second-device order lookup require a hosted backend. The local build does not submit a retailer order, charge a payment method, issue a store exit credential or replace a retailer receipt. The handoff describes the desired connected experience.

## Included materials

ZXing browser code and its license are in `public/assets/`. Store directory attribution is in `stores.js`. Product references and image links are recorded alongside each product. Some product images and optional catalog sources require internet access. The included package-label sheet uses local development identifiers for the delivery workflow.
