# Design

## Context

The search (archives `add-route-photos` and `photos-near-one-place`) takes files of Wikimedia Commons with coordinates 300 m or nearer to the line, a free licence and a wide picture. Nothing checks what the picture shows. In a sample of 17 routes 31% of the photos in 13 routes and 28% in the other four were not about the walk: a pencil museum, alpacas, a truck, a bus, house fronts, macro shots of plants, a road sign.

Commons has no field "what is on the picture". The search answer has the name of the file. The details have the categories, which volunteers write, most of them in English.

## Decisions

**Words of the name and the categories decide.** Two lists of words: one word for another subject drops the photo, and one word for a landscape or a landmark is necessary to keep it. The lists are in `photo-subject.ts` with words of English and the main languages of the measured regions. A model that looks at the picture would be better, but it needs a download of some megabytes or a server and money. The structured data of Commons ("depicts") needs one more request for each part of the files; it was not measured.

**A photo that says nothing about itself does not pass.** `DSC_0042` with the category "2018 in Tbilisi" can be anything. The owner wants few good photos, not eight random ones. The price: some good photos do not pass (the column "pass" below).

**Categories about the file do not count.** "Cultural heritage monuments in Georgia with known IDs" or "Images from Wiki Loves Earth" are on photos of doors and tables too. The part "by <author>" of a category does not count either: "Cars by John Hill" is not a hill.

**The limit is 200 m.** A photo should show what a person sees from the line. With 200 m and with 300 m the same 10 of the first 12 routes have eight photos, so the smaller limit costs nothing there. It costs a little where photos are few: of 42 pieces of 5 km cut from four long routes, 21 have a photo with 200 m and 22 with 300 m. The photos between 200 m and 300 m are not worse by subject; they show the next village or the monastery on the next hill.

**One good photo is enough.** This replaces the decision of `add-route-photos` that one or two photos look like a mistake. That was true for random photos. On 21 of the 42 pieces of 5 km the new search finds photos, and on 15 of the 21 only one or two: with the old minimum these 15 would show nothing.

**A picture more than 2.5 times wider than high does not pass.** In the strip it is cut to a random middle, and in the large view it is a thin band.

**The same name with another number is a series up to 500 m.** Authors upload "Alp Wärgistal 01" to "34" from one walk. The old limit of 100 m stays for photos with different names. A photo of a series does not take a free part of the line.

**Order: an assessed photo, then a landscape before a landmark, then the nearest.** The mark of Commons users ("quality image") stays first.

**The name is checked before the request for the details.** The name alone drops a part of the files, so the strict choice does not need many more requests.

## Measurements

Real Commons, 2026-12-28, saved answers. "Usable" are JPEG files with a good size and shape 200 m or nearer to the line; "pass" are those with a suitable subject. For a route with a lot of files only a sample has details. "Relevant" is a judgement by eye on two contact sheets by the author of the change, not a blind one: a landscape, a trail, nature, a landmark or a view of a town is relevant; a house front, a street with cars, a sign, a person, a vehicle, a macro shot is not.

| Route | Files ≤ 200 m | Usable | Pass | Relevant before | Relevant after |
| --- | --- | --- | --- | --- | --- |
| Alaudin lakes, Tajikistan | 2 | 2 | 0 | 0 of 2 | no photos |
| Cat Bells, England | 1127 | 100 | 28 | 6 of 8 | 7 of 8 |
| Gergeti, Georgia | 338 | 233 | 140 | 6 of 8 | 8 of 8 |
| Grindelwald, Switzerland | 647 | 269 | 62 | 7 of 8 | 8 of 8 |
| Karakol, Kyrgyzstan | 1 | 0 | 0 | no photos | no photos |
| Český Krumlov, a town | 1400 | 227 | 118 | 5 of 8 | 8 of 8 |
| Lac Blanc, France | 171 | 134 | 122 | 7 of 8 | 8 of 8 |
| Magome → Tsumago, Japan | 295 | 202 | 22 | 5 of 8 | 6 of 8 |
| Monterosso → Vernazza, Italy | 750 | 222 | 122 | 8 of 8 | 8 of 8 |
| Omalo → Dartlo, Georgia | 38 | 27 | 16 | 7 of 8 | 7 of 8 |
| Passau → Linz, bike, 96 km | 1144 | 212 | 45 | 3 of 8 | 7 of 8 |
| Sabaduri, bike, 109 km | 505 | 80 | 16 | 5 of 8 | 7 of 8 |
| Tbilisi, a town | 2187 | 260 | 85 | 3 of 8 | 6 of 8 |
| **13 routes** | | | | **62 of 90, 69%** | **80 of 88, 91%** |
| Koruldi, Georgia | 49 | 44 | 30 | 7 of 8 | 8 of 8 |
| Lisbon, a town | 2905 | 207 | 25 | 4 of 8 | 8 of 8 |
| Mist Trail, USA | 300 | 153 | 114 | 6 of 8 | 8 of 8 |
| Tre Cime, Italy | 144 | 114 | 34 | 6 of 8 | 8 of 8 |
| **4 routes that the lists did not see** | | | | **23 of 32, 72%** | **32 of 32** |

The word lists were written while looking at the answers of the first 13 routes. The last four routes were run once, after the lists were ready, and nothing changed after them.

Requests for one search: 1 to 17 (2 to 16 before). The town of Lisbon needs the most, 8 searches and 9 requests for details (4 and 4 before).

## Risks / Trade-offs

- The words are not the picture. What still passes: "Cinema walk of fame" (`walk`), a street with the category of a lake, a plate on a house with the name "View near …", melting snow in the category of a mountain. The author can remove a photo in the dialog as before.
- Streets and houses of an old town are dropped with the ordinary ones. A walk in a town gets churches, castles, bridges and views.
- A place with names in a language that the lists do not have passes only through its English categories.
- A strict search asks for the details of more files. The limits of the search (8 circles, 30 s) did not change.
