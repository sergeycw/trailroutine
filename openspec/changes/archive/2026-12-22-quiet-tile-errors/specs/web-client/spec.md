## MODIFIED Requirements

### Requirement: Тост при ошибке тайлов

Если тайлы включённого слоя не загружаются, новое приложение SHALL показывать один тост `Map tiles failed to load` с названием слоя. Тост SHALL появляться сразу, если у слоя ещё нет загруженных тайлов или сервис отказывает (`401`, `403`, `429`, `503`); у слоя с тайлами — только при повторных сбоях (3 за 60 с, растянутые хотя бы на 5 с). Без сети и на `404` тоста SHALL NOT быть. Ошибка подложки OpenFreeMap Outdoor или Tracestrack Topo SHALL давать откат (capability `map-layers`).

#### Scenario: Сервер тайлов недоступен

- **WHEN** открыт адрес с `l=O`, а запросы тайлов OpenStreetMap завершаются ошибкой
- **THEN** появляется один тост `Map tiles failed to load` с названием OpenStreetMap, карта остаётся рабочей

#### Scenario: Разовый сбой показанного слоя

- **WHEN** слой OpenStreetMap уже показал тайлы, а тайлы нового зума разом отвечают `500`
- **THEN** тоста `Map tiles failed to load` нет

#### Scenario: Тайла нет в покрытии

- **WHEN** сервер оверлея отвечает `404` на часть тайлов
- **THEN** тост не появляется, остальные тайлы слоя показаны

#### Scenario: Ошибка подложки Tracestrack

- **WHEN** открыт адрес с `l=Tt`, а тайлы подложки Tracestrack Topo завершаются ошибкой `503`
- **THEN** тоста `Map tiles failed to load` нет, есть тост отката `Tracestrack Topo is unavailable`

#### Scenario: Ошибка подложки OpenFreeMap

- **WHEN** тайлы подложки OpenFreeMap Outdoor завершаются ошибкой `503`
- **THEN** тоста `Map tiles failed to load` нет, есть тост отката `OpenFreeMap Outdoor is unavailable`
