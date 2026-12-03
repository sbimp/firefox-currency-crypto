# Changelog

## 1.1.1 — 2026-12-03
- Search understands everyday names in English and Russian ("manat", "доллар", "рубль", "биткоин"…), matches the start of any word, and ranks currencies above look-alike coin tickers (manat before MANA).
- Each row shows the full currency name; coins get a "crypto" tag.
- Compact status: "Binance + Coinbase · 4 s", age of the least fresh source.

## 1.1.0 — 2026-12-03
- Redesign: "You give / You get" rows, type in either side, swap keeps amounts with their currencies.
- Coin badges in brand colours, currency symbols for fiat, vector icons.
- Freshness dot: green / amber / red.
- Embedded Manrope font (Latin, Cyrillic, currency signs).
- Longer network timeout for slow connections; base rates appear before the live layer finishes.

## 1.0.0 — 2026-12-03
- First version: toolbar popup, Coinbase + Binance with ExchangeRate-API / currency-api / ECB fallbacks, favourites, custom TMT rate, light/dark theme, English and Russian.
