## MODIFIED Requirements

### Requirement: Тайлы BRouter на том же origin

Клон SHALL отдавать тайлы `.rd5` по `/tiles/<имя>.rd5` и файлы карты `/tiles/places.pmtiles` (места) и `/tiles/trails.pmtiles` (тропы) из бакета R2 `nakarte-tiles`. Ответ SHALL поддерживать `HEAD` и Range-запросы: `206` с `Content-Range` на корректный диапазон, `416` на некорректный, `404` на отсутствующий тайл. Файлы SHALL отдаваться с `Cache-Control: no-store` (синхронизация перезаписывает их под теми же ключами). Остальные ключи бакета SHALL получать `404`.

#### Scenario: Range-запрос

- **WHEN** клиент запрашивает `/tiles/E40_N40.rd5` с `Range: bytes=0-0`
- **THEN** ответ `206` с `Content-Range: bytes 0-0/<размер>` и `Cache-Control: no-store`

#### Scenario: Тайла нет в бакете

- **WHEN** маршрут прокладывается в районе, тайла которого нет в бакете
- **THEN** запрос тайла получает `404`, отрезок остаётся прямым с уведомлением об ошибке

#### Scenario: Служебный файл синхронизации

- **WHEN** клиент запрашивает `/tiles/manifest.json`
- **THEN** ответ `404`, хотя объект есть в бакете

#### Scenario: Файл мест

- **WHEN** карта запрашивает `/tiles/places.pmtiles` с `Range: bytes=0-6`
- **THEN** ответ `206` с первыми семью байтами файла

#### Scenario: Файл троп

- **WHEN** карта запрашивает `/tiles/trails.pmtiles` с `Range: bytes=0-6`
- **THEN** ответ `206` с первыми семью байтами файла
