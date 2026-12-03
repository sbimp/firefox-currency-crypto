# Currency & Crypto Converter — Firefox extension

**[English](#english) · [Русский](#русский)**

<p>
  <img src="docs/screenshot-btc.png" width="250" alt="BTC to USD">
  <img src="docs/screenshot-dark.png" width="250" alt="Dark theme">
  <img src="docs/screenshot-ru.png" width="250" alt="Russian UI">
</p>

## English

A simple, private converter for currencies and cryptocurrencies. Click the toolbar button, pick two currencies, type an amount — done. No hover pop-ups, no page access.

**Features**
- 170+ fiat currencies and 400+ cryptocurrencies, searchable by code or name.
- Live rates: Coinbase (refreshed every minute) plus Binance spot prices for coins in use (every 10 s while the popup is open). Binance quotes in USDT, so prices are converted USDT → USD at the actual USDT rate.
- Automatic fallbacks if a source is unreachable: ExchangeRate-API → currency-api → ECB (daily rates, clearly labelled).
- The status line always shows where a rate came from and how old it is.
- Favourite pairs with live values, swap, click-to-copy result.
- Turkmen manat (TMT): official rate or your own market rate.
- Light/dark theme, English and Russian UI.

**Privacy**
- The only permission is `storage` (to remember your pairs and the last rates).
- No access to websites you visit, no analytics, no accounts, no data collection.
- Network requests go only to the public rate APIs listed above.

**Install**
- From addons.mozilla.org (link will be added after review), or
- For development: `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on…* → `extension/manifest.json`.

**Build**
```
python build.py        # -> dist/currency-crypto-converter-<version>.zip
```
No bundler, no minification — the code in `extension/` is exactly what ships.

**Tests**: `tests/test_popup.py` (Selenium + Firefox ESR, geckodriver).

## Русский

Простой и приватный конвертер валют и криптовалют. Нажмите кнопку на панели, выберите две валюты, введите сумму — готово. Без всплывашек при наведении и без доступа к страницам.

**Возможности**
- 170+ обычных валют и 400+ криптовалют, поиск по коду и названию.
- Актуальные курсы: Coinbase (обновление раз в минуту) и цены Binance для используемых монет (каждые 10 с, пока окно открыто). Binance котирует в USDT, поэтому цена пересчитывается в USD по реальному курсу USDT.
- Автоматические запасные источники: ExchangeRate-API → currency-api → ЕЦБ (курс за день, это явно подписано).
- В строке статуса всегда видно, откуда курс и сколько ему секунд.
- Избранные пары с живыми курсами, обмен местами, копирование результата кликом.
- Туркменский манат (TMT): официальный курс или свой рыночный.
- Светлая/тёмная тема, русский и английский интерфейс.

**Приватность**: единственное разрешение — `storage`; никакого доступа к сайтам, аналитики и сбора данных.

## License

MIT © Alex R (sbimp)
