# Delta: web-client

## MODIFIED Requirements

### Requirement: Единый вид меню

Пункты всех выпадающих меню и строки списков — `All layers`, Configure layers, даты снимков, результаты поиска, список треков — SHALL быть одного вида: шрифт 14 px, строка 24 px (строка результата с подписью — выше на строку подписи). Подписи секций и служебные кнопки (`Configure layers`, `Add custom layer`) SHALL быть 12 px.

#### Scenario: Строки списка и пункты меню одной высоты

- **WHEN** пользователь открывает `All layers`, меню списка треков и Configure layers
- **THEN** строка подложки и оверлея, пункт меню списка и строка Configure layers — по 24 px высотой со шрифтом 14 px
