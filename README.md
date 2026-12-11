# TradesTrust Parts Locator

TradesTrust Parts helps tradespeople identify a part and find a nearby supply counter. Built at Austin Supabase Builder Day.

[Open the live app](https://tradestrust-parts-locator.tradestrust.chatgpt.site/)

## Austin pickup checks

A pickup record identifies the catalog part, manufacturer, model, retailer branch, official product URL, fulfillment method and observation time. Only an explicit store quantity qualifies for an exact count. A retailer's explicit lower bound can qualify for the two-unit filter. Store pickup availability without a number stays in a separate group. Shipping, warehouse stock and order-quantity selectors do not establish local inventory.

The app ranks branches reporting two or more units first, nearest first. It refreshes saved records from Supabase while open and expires pickup checks after two hours. The December 10 competition dataset contains time-of-check observations of official retailer pages. The site does not place orders or reserve stock.

A price at the selected store's online pickup checkout is labeled separately from a retailer's published online price. A Ferguson Home reference must match both manufacturer and part number. Its availability never counts toward a Ferguson branch.

## Run and verify

Serve the static app with `python3 -m http.server 8080 --directory dist`. Run `node --test tests/stock.test.mjs` for the stock rules, source matching, price scope and ranking checks.

To initialize a fresh database, run `database/schema.sql`, then `database/pickup.sql`, then `database/catalog.sql`. Generate the seed SQL from the catalog and pickup snapshots with `node scripts/seed.mjs`. Public visitors have read-only access to store inventory. Device-scoped recent lookups use their own table.
