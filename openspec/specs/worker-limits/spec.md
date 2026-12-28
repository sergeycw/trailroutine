# worker-limits Specification

## Purpose
Защита Worker'ов клона (`nakarte-elevation`, `nakarte-tracks`, `nakarte-cors-proxy`) от перерасхода на Cloudflare: потолок ресурсов на один вызов и частота запросов с одного IP.

## Requirements

### Requirement: Ответ при превышении частоты

Запрос сверх лимита SHALL получать `429` с телом `Too many requests\n`, заголовком `Retry-After: 60` и теми же CORS-заголовками, что ответ сервиса на этот путь: отражённый разрешённый `Origin` с `Access-Control-Allow-Credentials: true` у API высот, треков и прокси. Запрос с неразрешённым `Origin` к сервису со списком origin SHALL получать `403`, как без лимита.

#### Scenario: Клиент видит ошибку, а не сбой CORS

- **WHEN** клон на `https://nakarte-routing.pages.dev` превысил лимит хранилища треков
- **THEN** ответ `429` содержит `Access-Control-Allow-Origin: https://nakarte-routing.pages.dev`, и браузер отдаёт клиенту статус

### Requirement: Потолок ресурсов на вызов

Один вызов Worker'а SHALL прерываться платформой при превышении потолка: `nakarte-elevation` — 10 секунд CPU, `nakarte-tracks` и `nakarte-cors-proxy` — 500 мс CPU; подзапросов — 10 у `nakarte-tracks`, 50 у `nakarte-cors-proxy` и 1 100 у `nakarte-elevation` (запрос API читает не больше 512 раз).

#### Scenario: Зависший запрос

- **WHEN** вызов `nakarte-tracks` расходует больше 500 мс CPU
- **THEN** платформа прерывает его с ошибкой, а не досчитывает до 30 секунд

### Requirement: Только основной адрес Worker'а

Worker'ы клона SHALL отвечать только по одному основному адресу: `<worker>.nakarte-routing.workers.dev` или, у сервиса со своим доменом, только по этому домену (`account.trailroutine.com` у сервиса входа). Version URL (`<версия>-<worker>.nakarte-routing.workers.dev`) и их алиасы SHALL быть выключены для всех версий: иначе старая версия со старыми лимитами обходит лимиты новой.

#### Scenario: Запрос к старой версии

- **WHEN** клиент шлёт `POST https://887323ef-nakarte-elevation.nakarte-routing.workers.dev/` с точкой и разрешённым `Origin`
- **THEN** код старой версии не выполняется, ответ не `200`

#### Scenario: Основной адрес

- **WHEN** клиент шлёт `POST https://nakarte-elevation.nakarte-routing.workers.dev/` с точкой и разрешённым `Origin`
- **THEN** отвечает текущая версия, как раньше

#### Scenario: Сервис со своим доменом

- **WHEN** клиент шлёт запрос сервису входа по адресу `trailroutine-account.nakarte-routing.workers.dev`
- **THEN** код сервиса не выполняется, ответ не `200`

### Requirement: Бюджет чтений R2 у API высот

Запросы API высот с одного IP SHALL тратить общий бюджет чтений хранилища: запрос тратит одну единицу на каждые 64 запланированных чтения (с округлением вверх), бюджет — 32 единицы за окно 60 секунд. Запрос сверх бюджета SHALL получать `429` с теми же заголовками, что при превышении частоты. Запрос без чтений бюджет не тратит. Без IP клиента бюджет не ограничивается.

#### Scenario: Несколько длинных профилей подряд

- **WHEN** с одного IP за минуту пришли 4 запроса по 470 чтений (по 8 единиц)
- **THEN** все получают `200`

#### Scenario: Пятый длинный профиль за минуту

- **WHEN** с того же IP за ту же минуту пришёл пятый такой запрос
- **THEN** ответ `429` с `Retry-After: 60` и отражённым `Origin`

### Requirement: Частота запросов к Pages Functions

Запросы к Pages Functions клона (`/tiles/`, `/brouter-wasm/`) SHALL ограничиваться общим счётчиком: 1 200 с одного IP за окно 60 секунд. Запрос сверх лимита SHALL получать `429` с телом `Too many requests\n` и `Retry-After: 60`, функция при этом не вызывается. Без IP клиента, без счётчика (локальный запуск) или при его сбое запрос SHALL проходить. Счётчик SHALL быть недоступен снаружи, кроме как из функций клона.

#### Scenario: Флуд тайлов BRouter

- **WHEN** с одного IP за минуту пришло больше 1 200 запросов к `/tiles/` и `/brouter-wasm/`
- **THEN** лишние получают `429`, R2 не читается

#### Scenario: Статика сайта

- **WHEN** браузер запрашивает `/` или файлы сборки
- **THEN** функции и счётчик не вызываются

### Requirement: Частота запросов к Worker'ам с одного IP

Каждый Worker клона SHALL ограничивать число запросов с одного IP за окно 60 секунд, отдельным счётчиком на группу: API высот — 60, треки — 60 и из них записи (`POST`) — 10, прокси — 1200 на хосты тайловых слоёв клона и 300 на остальные. Учёт допускает приблизительность платформы (счёт по локациям Cloudflare).

#### Scenario: Превышение лимита API высот

- **WHEN** с одного IP за минуту пришло больше 60 запросов к API высот с разрешённым `Origin`
- **THEN** лишние запросы получают `429`

#### Scenario: Запрос без IP клиента

- **WHEN** у запроса нет IP клиента (локальный `wrangler dev`, тестовый стенд)
- **THEN** частота не ограничивается

#### Scenario: Спам записей треков

- **WHEN** с одного IP за минуту пришло 11 `POST` в хранилище треков
- **THEN** одиннадцатый получает `429`, `GET` с того же IP ещё проходят

#### Scenario: Импорт по ссылке и тайлы слоёв

- **WHEN** с одного IP за минуту пришло 301 запрос через прокси к произвольному хосту
- **THEN** 301-й получает `429`, тайлы слоёв клона с того же IP ещё проходят

#### Scenario: Тайлы Tracestrack — тайлы слоя

- **WHEN** с одного IP за минуту пришло 301 запрос тайлов `tile.tracestrack.com` через прокси
- **THEN** все проходят: они считаются счётчиком тайловых слоёв (1200), а не остальных хостов

### Requirement: Rate of cards

The track storage SHALL accept not more than 10 cards (`POST /card/{key}`) from one IP in 60 seconds, with a counter
separate from the writes of tracks. The function `/r/` SHALL use the counter of the other Pages Functions.

#### Scenario: Flood of cards

- **WHEN** one IP sends 11 cards in a minute
- **THEN** the eleventh gets `429`, and a write of a track from this IP still passes

#### Scenario: Flood of short links

- **WHEN** one IP sends more than 1 200 requests to the functions in a minute, `/r/` included
- **THEN** the extra requests get `429`, and R2 is not read
