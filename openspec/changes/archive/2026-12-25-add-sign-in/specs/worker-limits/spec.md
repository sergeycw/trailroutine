# Spec Delta

## MODIFIED Requirements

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
