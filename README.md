<p align="center">
  <img src="store/icon-128.png" width="96" height="96" alt="">
</p>

<h1 align="center">Currency &amp; Crypto Converter</h1>

<p align="center">
  A fast, private currency and crypto converter for Firefox.<br>
  Click the button, pick two currencies, type an amount.
</p>

<p align="center">
  <a href="https://addons.mozilla.org/firefox/addon/currency-crypto-converter/"><img alt="Get the add-on for Firefox" src="https://img.shields.io/badge/Firefox-Get_the_add--on-FF7139?logo=firefoxbrowser&logoColor=white&style=for-the-badge"></a>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-1.1.1-1e88e5?style=flat-square">
  <img alt="Manifest V3" src="https://img.shields.io/badge/manifest-v3-2dd4a8?style=flat-square">
  <img alt="Permissions" src="https://img.shields.io/badge/permissions-storage_only-2dd4a8?style=flat-square">
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-667085?style=flat-square">
</p>

<p align="center"><b>English</b> · <a href="#русский">Русский</a></p>

<p align="center">
  <img src="store/slide-01-convert.png" width="820" alt="Convert in one click">
</p>

## Why

Most converter add-ons in the store are abandoned, have no reviews, or ask to read every page you visit. This one needs a single permission (`storage`), never touches the pages you browse, and shows you where every rate comes from and how old it is.

## Features

- **170+ currencies and 400+ coins**, searchable by code, by name, or by the word you actually use ("manat", "доллар", "bitcoin").
- **Live rates.** Coinbase rates refresh every minute. Prices of the coins you are looking at come from Binance every 10 seconds while the popup is open.
- **Correct crypto prices.** Binance quotes coins in USDT, so the price is converted at the real USDT rate instead of assuming 1 USDT = 1 USD.
- **Automatic fallbacks.** If Coinbase is unreachable: ExchangeRate-API, then currency-api, then the ECB. Daily rates are clearly labelled.
- **Freshness indicator.** Green: live. Amber: a daily rate or older than three minutes. Red: offline, showing saved rates.
- **Two-way input.** Type in "You give" or in "You get". Swap keeps each amount with its currency.
- **Favourite pairs** with live values, one-click copy of the result.
- **Custom market rate** for currencies with an unrealistic official peg (Turkmen manat built in, official rate one click away).
- Light and dark theme that follows the system, English and Russian UI.

<p align="center">
  <img src="store/slide-02-both-ways.png" width="410" alt="Type on either side">
  <img src="store/slide-03-search.png" width="410" alt="Find it by name">
</p>
<p align="center">
  <img src="store/slide-04-custom-rate.png" width="410" alt="Your own market rate">
  <img src="store/slide-05-private.png" width="410" alt="Private by design">
</p>

## Privacy

- Single permission: `storage`, to remember your pairs, favourites and the last downloaded rates.
- No access to web pages, no analytics, no accounts, no data collection.
- Network requests go only to the public rate APIs below. No cookies or identifiers are sent.

Details: [PRIVACY.md](PRIVACY.md).

## Data sources

| Source | Used for | Update rate |
|---|---|---|
| [Coinbase](https://api.coinbase.com/v2/exchange-rates?currency=USD) | Main table: fiat and crypto | about 1 min |
| [Binance](https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT) | Live price of coins in the current pair and favourites | 10 s while open |
| [ExchangeRate-API](https://open.er-api.com/v6/latest/USD) | Fallback, fiat | daily |
| [currency-api](https://github.com/fawazahmed0/exchange-api) | Fallback, fiat and crypto | daily |
| [ECB via Frankfurter](https://frankfurter.dev) | Fallback, major fiat | daily |

Rates are for information only. Banks and exchanges apply their own spreads and fees.

## Install

- **Firefox:** [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/currency-crypto-converter/) (Firefox 140 or newer).
- **From source:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and select `extension/manifest.json`.

## Development

```
extension/        the add-on exactly as shipped (no bundler, no minification)
  rates.js        data layer: sources, fallbacks, Binance overlay
  popup.*         UI
  data/           bundled currency names and coin colours
  fonts/          Manrope (SIL OFL 1.1)
tests/            Selenium end-to-end test (Firefox ESR + geckodriver)
tools/            store screenshot generators
build.py          packs extension/ into dist/*.zip
```

```
python build.py
python tests/test_popup.py dist/currency-crypto-converter-1.1.1.zip out/
```

Bug reports and ideas: [Issues](https://github.com/sbimp/firefox-currency-crypto/issues).

---

## Русский

Быстрый и приватный конвертер валют и криптовалют для Firefox. Нажмите кнопку на панели, выберите две валюты, введите сумму.

**Зачем ещё один.** Большинство конвертеров в магазине заброшены, без отзывов или просят доступ ко всем страницам. Этому нужно одно разрешение (`storage`), он не трогает открытые сайты и всегда показывает, откуда взят курс и насколько он свежий.

**Возможности**
- **170+ валют и 400+ монет**, поиск по коду, названию и разговорному слову («манат», «доллар», «биткоин»).
- **Живые курсы:** Coinbase раз в минуту; цены монет из текущей пары и избранного — с Binance каждые 10 секунд, пока окно открыто.
- **Точная цена крипты:** Binance котирует в USDT, поэтому цена пересчитывается по реальному курсу USDT, а не «1 USDT = 1 USD».
- **Запасные источники:** если Coinbase недоступен — ExchangeRate-API, currency-api, ЕЦБ. Курс за день подписан явно.
- **Индикатор свежести:** зелёный — живой курс, жёлтый — курс за день или старше трёх минут, красный — нет связи, показаны сохранённые курсы.
- **Ввод с обеих сторон:** можно ввести «Отдаю» или «Получаю»; при обмене местами суммы остаются при своих валютах.
- **Избранные пары** с живыми курсами, копирование результата в один клик.
- **Свой рыночный курс** для валют с нереальным официальным курсом (туркменский манат уже настроен, официальный — в один клик).
- Светлая и тёмная тема по системе, русский и английский интерфейс.

<p align="center">
  <img src="docs/popup-ru-dark.png" width="300" alt="Тёмная тема">
  <img src="docs/popup-ru-light.png" width="300" alt="Светлая тема">
</p>

**Приватность:** единственное разрешение — `storage`; никакого доступа к сайтам, аналитики, аккаунтов и сбора данных. Подробно — [PRIVACY.md](PRIVACY.md).

**Установка:** [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/currency-crypto-converter/) (Firefox 140+).

Курсы носят справочный характер: банки и обменники добавляют свою наценку и комиссии.

## License

Code: [MIT](LICENSE) © 2026 Alex R ([@sbimp](https://github.com/sbimp)).
Font: Manrope © The Manrope Project Authors, [SIL Open Font License 1.1](extension/fonts/OFL-Manrope.txt).
