# Design

## Context

The panel of `add-web-elevation-profile` had the name and the summary in a column of 20 rem on the left of the graph, and the profile button above the panel closed it. The cross of the panel was removed on 2026-10-30: on a wide screen it was in the middle of the panel, and users did not find it. The change `slope-profile` colored the graph by steps of 3, 6, 10, 15 and 25 % from yellow to dark red (an owner decision of that time) and left the summary in degrees (backlog).

The owner accepted the report of the audit on 2026-12-14: the button becomes the header of the panel with a cross, one length, percent, a calm palette, four numbers in the summary.

## Decisions

- **The header is one line above the graph [владелец].** The cross is at the right end of the panel, not at the end of a left column, so the reason of the removal in 2026-10-30 does not apply. On a phone, the numbers are a second line.
- **Four numbers: length, ascent, descent, maximum height; the others behind `More` [владелец].** The second line keeps the order «path, then heights» of `profile-summary-columns`. The two columns go away with the left column: the graph gets about 340 px more on a computer. `More` takes 20 px of the graph, the panel height stays.
- **The profile button has no numbers [агент].** The editor row has the length below the name, and it shows the ascent of a routed line. A third length on the screen was the complaint of the audit.
- **One precision [агент].** The panel and the cursor use `formatLength` of the track list: two decimals under 10 km, one under 100 km.
- **The slopes of the summary come from the colored sections [агент].** The old calculation took the grade between adjacent sample points, 10–50 m apart. That is noise on elevation data with a cell of 90 m. In degrees the difference from the legend was hidden; in percent the summary would give a maximum that no section of the graph has.
- **One muted blue hue [агент].** The report gave two variants: one hue, or thresholds by activity. Thresholds by activity would change the colors of one track with the selected activity, and a track from a file has no activity. The thresholds stay. The lightness goes from 0.94 to 0.40 in OKLCH.

## Risks

- The colors no longer say «danger» on a very steep section: the darkest step and the cursor show it.
- The attribution of the map stays expanded above the open panel until the first map move. The change of audit day 3 collapses it.
