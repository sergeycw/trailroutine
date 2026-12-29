## MODIFIED Requirements

### Requirement: Своё хранилище треков

Клон SHALL сохранять и открывать ссылки `nktl=` через своё хранилище треков (capability `track-storage`), а не через `tracks.nakarte.me`. Ключ, которого нет в своём хранилище (ссылки, которые раздавал nakarte.me), SHALL читать сам Worker хранилища из `tracks.nakarte.me` и хранить копию у себя; браузер SHALL ходить только в своё хранилище.

#### Scenario: Copy link в клоне

- **WHEN** пользователь клона нажимает «Copy link» в диалоге «Share route» и открывает ссылку
- **THEN** запросы `POST` и `GET /track/{key}` уходят на Worker клона, а не на `tracks.nakarte.me`

#### Scenario: Ссылка nakarte.me с nktl

- **WHEN** пользователь открывает ссылку nakarte.me с `nktl={key}`, которого нет в своём хранилище
- **THEN** браузер запрашивает `GET /track/{key}` у Worker'а клона, Worker берёт трек из `tracks.nakarte.me`, трек открывается, а запросов браузера к `*.nakarte.me` нет
