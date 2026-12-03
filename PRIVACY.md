# Privacy Policy — Currency & Crypto Converter

_Last updated: 3 December 2026_

**Short version: the add-on collects nothing about you.**

## What the add-on stores
Locally in your browser (`browser.storage.local`), never sent anywhere:
- your selected currency pair, amount, favourite pairs and custom rate settings;
- the most recently downloaded exchange rates, so the popup can show them instantly and offline.

Removing the add-on deletes this data.

## Network requests
To get exchange rates, the popup requests public, anonymous endpoints:
- `api.coinbase.com` (exchange rates)
- `data-api.binance.vision`, `api.binance.com` (spot prices)
- `open.er-api.com`, `latest.currency-api.pages.dev`, `cdn.jsdelivr.net`, `api.frankfurter.dev` (fallbacks)

Requests are sent without cookies or credentials and contain only the currency codes needed. These services can see your IP address, as with any web request; their own privacy policies apply. Requests are made only while the popup is open.

## What the add-on does not do
- It does not read, modify or inject anything into the web pages you visit (it has no host permissions).
- It has no analytics, telemetry, advertising or accounts.
- It does not sell or share any data, because it collects none.

## Contact
Questions: [GitHub Issues](https://github.com/sbimp/firefox-currency-crypto/issues).

---

## Политика конфиденциальности (кратко)
Расширение ничего о вас не собирает. Локально в браузере хранятся только выбранные пары, избранное, настройки курса и последние загруженные курсы. Курсы запрашиваются анонимно, без cookie, только пока открыто окно, у публичных API: Coinbase, Binance, ExchangeRate-API, currency-api, ЕЦБ (Frankfurter). Доступа к страницам, аналитики и аккаунтов нет.
