# Шрифты в репозитории

Оба семейства распространяются по SIL Open Font License 1.1, которая прямо
разрешает включать шрифт в состав продукта. Файлы лежат здесь, а не грузятся
с CDN: дашборд обязан работать без интернета (конституция V, SC-011).

| Файлы | Семейство | Автор | Лицензия |
|---|---|---|---|
| `SofiaSans-*.woff2` | Sofia Sans | Lettersoup | OFL 1.1 |
| `SofiaSansExtraCondensed-*.woff2` | Sofia Sans Extra Condensed | Lettersoup | OFL 1.1 |

Наборы знаков разделены (`latin`, `latin-ext`, `cyrillic`, `cyrillic-ext`) и подключены через
`unicode-range`: браузер скачивает только нужный.

Полные тексты лицензий: <https://github.com/google/fonts> — каталоги `ofl/sofiasans` и
`ofl/sofiasansextracondensed`.
