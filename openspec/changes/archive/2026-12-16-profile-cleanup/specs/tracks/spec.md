## ADDED Requirements

### Requirement: Header of the profile panel

The header of the elevation profile panel SHALL show the track name, the numbers of the summary and, at its right end, the button `Close elevation profile`. The profile panel, the track list, the track card and the editor row SHALL show one length with the same number of decimals.

#### Scenario: Close the profile

- **WHEN** the elevation profile is open, and the user presses `Close elevation profile`
- **THEN** the profile panel closes

### Requirement: Slopes of the summary

The average and the largest slope of the profile summary SHALL come from sections of the same length as the colored sections of the graph. The slopes of the ascent SHALL use only the sections that go up, the slopes of the descent only the sections that go down. Without such sections the value SHALL be `-`.

#### Scenario: Slopes of the summary

- **WHEN** a profile has three sections of 100 m with the slopes +20 %, +10 % and −6 %
- **THEN** the ascent shows `15% / 20%`, the descent shows `6% / 6%`

## MODIFIED Requirements

### Requirement: Профиль высот трека и отрезка

«Show elevation profile» в меню трека SHALL открывать снизу карты панель с графиком высот вдоль всех отрезков трека, «Show elevation profile for segment» в меню на карте — вдоль редактируемого отрезка. Высоты SHALL браться из API высот в точках через равный шаг 10–50 м, не больше 10 000 точек, конец линии входит всегда. Расстояние между отрезками трека в профиль не входит. Новый профиль заменяет открытый, крестик в шапке панели закрывает. Панель SHALL показывать атрибуцию данных высот.

#### Scenario: Профиль трека

- **WHEN** у трека два отрезка по 1 км в 5 км друг от друга, и пользователь выбирает «Show elevation profile»
- **THEN** снизу открывается профиль длиной 2.00 km, в API уходит один запрос, в панели — ссылка на источник данных высот

#### Scenario: Профиль отрезка

- **WHEN** пользователь кликает правой кнопкой по линии трека с двумя отрезками и выбирает «Show elevation profile for segment»
- **THEN** профиль строится только по этому отрезку, редактирование отрезка продолжается

#### Scenario: Трек без линий

- **WHEN** у трека только точки, и пользователь выбирает «Show elevation profile»
- **THEN** появляется сообщение `Track is empty`, панель не открывается, запросов нет

### Requirement: Сводка профиля

Шапка панели профиля SHALL показывать расстояние, набор, сброс и наибольшую высоту, а по кнопке `More` — наименьшую высоту, высоту начала и конца, средний и наибольший уклон подъёма и спуска в процентах. Набор и сброс SHALL считаться по высотам, упрощённым с допуском 5 м: колебания меньше допуска не суммируются. Если без данных больше 2 % точек, SHALL показываться `Some elevation data missing`, а затронутые значения — с `~`; без данных совсем — `No elevation data`.

#### Scenario: Подъём и спуск

- **WHEN** высоты вдоль профиля 100, 200 и 150 м
- **THEN** набор 100 m, сброс 50 m, наименьшая 100 m, наибольшая 200 m

#### Scenario: Мелкие колебания

- **WHEN** высоты вдоль профиля 100, 103, 100, 103, 100 м
- **THEN** набор и сброс — 0 m

#### Scenario: Точки без данных

- **WHEN** API ответил `NULL` на часть точек профиля
- **THEN** график рвётся на этих точках, наименьшая высота не 0, в сводке — `Some elevation data missing`

### Requirement: Order of the profile summary

The header of the profile panel SHALL show the distance, the ascent, the descent and the maximum height in one line. The button `More` SHALL open a second line with the slopes of the ascent and of the descent, the minimum, the start and the finish; the button `Less` SHALL close it. In each line, the path SHALL be first, then the heights.

#### Scenario: Order of the summary

- **WHEN** the user opens the profile of a track, then presses `More`
- **THEN** the header shows Distance, Ascent, Descent, Max; after `More`, the second line shows Avg / max ascent, Avg / max descent, Min, Start, Finish

### Requirement: Кнопка профиля высот

Внизу карты по центру SHALL быть кнопка `Elevation profile`, пока редактируется трек с линиями и его профиль закрыт. Кнопка SHALL открывать профиль высот этого трека; пока он открыт, вместо кнопки SHALL быть шапка панели профиля. Чисел на кнопке нет: длина — в строке редактора. Профиль трека без правки открывается из его карточки и меню.

#### Scenario: Открыть профиль кнопкой

- **WHEN** пользователь правит трек и нажимает `Elevation profile`
- **THEN** снизу открывается профиль этого трека, кнопки нет; крестик в шапке профиль закрывает, и кнопка появляется снова

#### Scenario: Профиль после правки

- **WHEN** профиль редактируемого трека открыт, и пользователь нажимает «Finish editing»
- **THEN** профиль остаётся; после закрытия профиля кнопки нет

#### Scenario: Нет треков с линиями

- **WHEN** пользователь начал новый трек и поставил только одну точку
- **THEN** кнопки `Elevation profile` нет, со второй точкой она появляется

#### Scenario: Нет активного маршрута

- **WHEN** на карте видимые треки с линиями, ни один не правится, и профиль закрыт
- **THEN** кнопки `Elevation profile` нет

### Requirement: Раскраска профиля по крутизне

Заливка под линией графика профиля SHALL делиться на участки, и каждый участок SHALL заливаться цветом ступени по модулю своего уклона в процентах, округлённого до целого: `< 3`, `3–6`, `6–10`, `10–15`, `15–25`, `≥ 25 %`, от светлого к тёмному, одного приглушённого синего тона. Под графиком SHALL быть легенда ступеней с порогами `3 6 10 15 25 %`.

#### Scenario: Участки разной крутизны

- **WHEN** профиль длиной 1 км первую половину идёт ровно, а вторую поднимается на 100 м
- **THEN** начало графика залито цветом ступени `< 3`, конец — `15–25`, ступени `≥ 25` на графике нет; под графиком легенда с порогами `3 6 10 15 25 %`
