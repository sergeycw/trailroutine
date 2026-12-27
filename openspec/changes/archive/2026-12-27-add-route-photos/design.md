# Design

## Decisions

**The link keeps the photos, the reader does not search.** The reader sees exactly what the author approved. Commons often answers "too busy", and a search takes 8–25 s. Alternative: search when a link opens. Then nobody can remove a bad photo (1 of 19 in the test was bad), and each reader sends the route to Commons.

**The link keeps a file name, not an address.** `RoutePhoto` is the file path, the coordinates, the author and the licence. The app builds each address from fixed hosts. A foreign link cannot make the browser load another server.

**One request for each circle.** The generator `geosearch` with `imageinfo` and `coordinates` gives everything in one answer. Three to eight circles of 1500 m cover the line. The requests go one after another with a pause of 1.5 s: Commons answers parallel requests with `429`. The order of the circles spreads over the line, so a search that stops early still covers the route.

**Which photos.** Landscape JPEG, 1600 px or wider, with an author and a licence, 300 m or nearer to the line. Photos from the space station have the coordinates of the ground below, so their file names are excluded. The line has eight slots. Each slot takes an assessed photo first, then the nearest one.

**Fewer than three photos: no block.** One or two photos look like a mistake (owner, 2026-12-27).

**The search never blocks the link.** "Copy link" works during the search and takes the photos on the screen. A failure of Commons is silent. The limit of a search is 30 s.

**Photos belong to the line.** A change of the line drops them. A copy of the track keeps them. An empty list means that the author removed all photos, and the dialog does not search again.

**Place in the panel.** A row under the description on a wide window (owner chose variant A). On the phone the row is above the description: a long text would push it out of the half-open sheet.

## Risks

- Commons is busy for the whole search → no photos in this link. The author can open the dialog again.
- A file is deleted on Commons → the row drops the broken picture.
- The points of the route go to Wikimedia when the author opens the dialog → the Privacy page says it.
