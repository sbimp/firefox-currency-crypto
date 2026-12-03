# AMO listing — copy & paste

Submit at https://addons.mozilla.org/developers/addon/submit/distribution  →  **On this site**.

## Upload
- File: `dist/currency-crypto-converter-1.1.1.zip`
- Compatible: **Firefox** only (Firefox for Android — off; the popup is designed for desktop).
- "Do you need to submit source code?" → **No** (no build step, no minification, code is shipped as-is).

## Describe add-on (default locale: English)

**Name**
```
Currency & Crypto Converter
```

**Add-on URL (slug)**
```
currency-crypto-converter
```

**Summary** (≤ 250 characters)
```
Convert currencies and crypto in one click. Live rates from Coinbase and Binance with automatic fallbacks, 170+ currencies, 400+ coins, favourites, custom rates. One permission, no page access, no tracking.
```

**Description**
```
A fast, private converter for currencies and cryptocurrencies. Click the toolbar button, pick two currencies, type an amount. No hover pop-ups and no access to the pages you browse.

<b>Features</b>
<ul>
<li>170+ currencies and 400+ coins, search by code, name or everyday word ("manat", "dollar", "bitcoin").</li>
<li>Live rates: Coinbase every minute; prices of the coins you are viewing from Binance every 10 seconds while the popup is open.</li>
<li>Correct crypto prices: Binance quotes in USDT, so prices are converted at the real USDT rate.</li>
<li>Automatic fallbacks: ExchangeRate-API, currency-api, ECB. Daily rates are clearly labelled.</li>
<li>Freshness dot: green — live, amber — daily or older than 3 minutes, red — offline (saved rates shown).</li>
<li>Type in "You give" or "You get"; swap keeps each amount with its currency.</li>
<li>Favourite pairs with live values, one-click copy.</li>
<li>Custom market rate for currencies with an unrealistic official peg (Turkmen manat preset).</li>
<li>Light and dark theme, English and Russian interface.</li>
</ul>

<b>Privacy</b>
The only permission is "storage" (your pairs, favourites and the last downloaded rates). No host permissions, no analytics, no accounts. Requests go only to public rate APIs, without cookies, and only while the popup is open.

Rates are for information only; banks and exchanges add their own spreads and fees.

Open source (MIT): https://github.com/sbimp/firefox-currency-crypto
```

**Categories:** `Shopping` + `Other`

**Tags:** `currency`, `converter`, `crypto`, `bitcoin`, `exchange rate`

**Support email / website**
```
https://github.com/sbimp/firefox-currency-crypto/issues
```

**License:** MIT License

**Privacy policy:** "This add-on has a privacy policy" → paste the English part of `PRIVACY.md`.

**Notes to reviewer**
```
No build step and no minified code: the uploaded package is identical to https://github.com/sbimp/firefox-currency-crypto/tree/main/extension.

Network: the popup (and only the popup, while it is open) fetches public JSON endpoints with fetch(), credentials omitted:
- api.coinbase.com/v2/exchange-rates (main rates)
- data-api.binance.vision and api.binance.com /api/v3/ticker/price (live coin prices)
- open.er-api.com, latest.currency-api.pages.dev, cdn.jsdelivr.net (@fawazahmed0/currency-api), api.frankfurter.dev (fallbacks)
All of them send Access-Control-Allow-Origin: *, so no host permissions are requested.

Permissions: "storage" only (settings and cached rates). No content scripts, no background script, no remote code.
DOM is built with createElement/textContent only (no innerHTML).
Bundled font: Manrope (SIL OFL 1.1), extension/fonts/OFL-Manrope.txt.
data/crypto.json and data/fiat.json are static name/colour lists generated from api.coinbase.com/v2/currencies.

To test: click the toolbar button, choose BTC → USD, type an amount; type "manat" in the currency search; add a favourite with the star.
```

## Screenshots (upload in this order, 1280×800)
1. `store/slide-01-convert.png` — Convert in one click
2. `store/slide-02-both-ways.png` — Type on either side
3. `store/slide-03-search.png` — Find it by name
4. `store/slide-04-custom-rate.png` — Your own market rate
5. `store/slide-05-private.png` — Private by design

**Icon:** `store/icon-128.png` (AMO takes it from the manifest automatically; upload only if asked).

---

## Russian translation (Edit listing → language selector → Русский)

**Название**
```
Конвертер валют и криптовалют
```

**Краткое описание**
```
Конвертация валют и криптовалют в один клик. Живые курсы Coinbase и Binance с запасными источниками, 170+ валют, 400+ монет, избранное, свой курс. Одно разрешение, без доступа к страницам и слежки.
```

**Описание**
```
Быстрый и приватный конвертер валют и криптовалют. Нажмите кнопку на панели, выберите две валюты, введите сумму. Никаких всплывашек при наведении и никакого доступа к открытым сайтам.

<b>Возможности</b>
<ul>
<li>170+ валют и 400+ монет, поиск по коду, названию и разговорному слову («манат», «доллар», «биткоин»).</li>
<li>Живые курсы: Coinbase раз в минуту; цены монет, которые вы смотрите, — с Binance каждые 10 секунд, пока окно открыто.</li>
<li>Точная цена крипты: Binance котирует в USDT, цена пересчитывается по реальному курсу USDT.</li>
<li>Запасные источники: ExchangeRate-API, currency-api, ЕЦБ. Курс за день подписан явно.</li>
<li>Индикатор свежести: зелёный — живой курс, жёлтый — за день или старше 3 минут, красный — нет связи (показаны сохранённые курсы).</li>
<li>Ввод в «Отдаю» или «Получаю»; при обмене местами суммы остаются при своих валютах.</li>
<li>Избранные пары с живыми курсами, копирование в один клик.</li>
<li>Свой рыночный курс для валют с нереальным официальным курсом (туркменский манат уже настроен).</li>
<li>Светлая и тёмная тема, русский и английский интерфейс.</li>
</ul>

<b>Приватность</b>
Единственное разрешение — «storage» (пары, избранное, последние курсы). Нет доступа к сайтам, аналитики и аккаунтов. Запросы идут только к публичным API курсов, без cookie и только пока открыто окно.

Курсы справочные: банки и обменники добавляют свою наценку и комиссии.

Открытый код (MIT): https://github.com/sbimp/firefox-currency-crypto
```
