// The subject of a photo by the words of its name and of its categories on Commons (design relevant-route-photos).
// Commons has no field «what is on the picture»: the categories are the only text that most files have in English.

const words = (text: string) => new Set(text.trim().split(/\s+/));

// One of these words is enough to drop a photo: it is an object, a person or a room, not a place to walk through.
// Words that are often in names of places stay out: «bank», «inn», «plan», «cat».
const WRONG = words(`
    map scan document manuscript postcard stamp coin poster logo flag emblem drawing engraving painting fresco icon
    mosaic diagram chart screenshot book newspaper
    sign signage signpost plaque inscription graffiti advertisement advertising handwriting label
    people man men woman women child children boy girl portrait crowd protest demonstration pride festival ceremony wedding concert parade
    sport match football rugby skiing skier race player politician soldier
    statue sculpture bust relief carving memorial grave gravestone tombstone cemetery tomb
    interior indoor inside cellar museum exhibition exhibit artifact altar iconostasis organ ceiling furniture room
    kitchen stairs door window
    hotel hostel guesthouse restaurant cafe café pub bar shop store supermarket mall market school library hospital
    police office factory apartment housing house building skyscraper
    car automobile vehicle bus truck lorry van tram trolleybus train locomotive railway railroad rail station airport
    aircraft airplane aeroplane helicopter fighter motorcycle motorcyclist bulldozer tractor ship ferry parking highway
    motorway hwy junction tunnel street insulator pylon substation transformer
    food dish drink bottle beer wine cuisine
    insect beetle butterfly moth lepidoptera spider arachnid bird reptile lizard snake turtle frog amphibian snail
    fungus fungi mushroom lichen moss flower flora fauna orchid plant seed inaturalist specimen fossil mineral
    mapillary
    bahnhof friedhof strasse straße gasse wohnhaus wirtshaus gasthaus parkplatz marktplatz gare rue musée museo stazione
    animal fish carp dog cattle cow donkey alpaca
`);

// A wide place: what a person looks at from the line
const SCENERY = words(`
    view seen overlooking viewpoint panorama panoramic landscape scenery scenic aerial skyline cityscape horizon sunset sunrise
    mountain mount mt summit peak ridge pass saddle hill cliff rock crag gorge canyon ravine valley plateau glacier
    moraine volcano fell waterfall cascade lake pond reservoir lagoon sea coast coastline beach bay harbour harbor cape island river stream
    creek brook spring forest woods woodland meadow pasture vineyard alp alps nature wilderness snow autumn
    trail path footpath trekking hiking hiker hike walk
    montagne mont lac col aiguille vallée vue sentier plage
    monte lago passo valle sentiero spiaggia veduta mirador playa montaña
    berg gipfel gletscher schlucht wanderweg blick aussicht alm
    მთა მთები მთების ტბა ხეობა ხედი უღელტეხილი ჩანჩქერი
    гора озеро перевал долина ледник водопад вид панорама тропа
`);

// Something that people walk to
const LANDMARK = words(`
    church chapel cathedral basilica monastery abbey convent temple shrine mosque synagogue castle fortress fort tower
    palace citadel ruin ruins bridge footbridge aqueduct windmill watermill lighthouse refuge hut
    veste festung église chapelle château chiesa castello iglesia castillo kirche kapelle kloster burg schloss
    ეკლესია ტაძარი მონასტერი ციხე კოშკი კოშკები
    церковь храм монастырь крепость замок башня мост
`);

// «Park», «road» and «reserve» alone are also in towns
const SCENERY_PHRASE =
    /national park|nature reserve|protected area|dirt road|eurovelo|réserve naturelle|parc national/i;

// German joins the kind of a place to its name: «Wetterhorn», «Hallstättersee», «Nibelungenbrücke». Not «berg» and
// «burg»: they end the names of towns.
const SCENERY_ENDING = /.{3}(?:horn|spitze|gletscher|(?<!tennes)see|joch|radweg)$/;
const LANDMARK_ENDING = /.{3}(?:brücke|kirche|kapelle|schloss|kloster)$/;

export type PhotoSubject = 'scenery' | 'landmark';

// Categories about the file, not about the picture. A lot of them have words of the lists above: «Cultural heritage
// monuments in Georgia with known IDs», «Images from Wiki Loves Earth», «Forest Service photographs reviewed by …».
const ABOUT_FILE =
    /^(?:files?|images?|media|photos?|photographs?|pictures|uploads?|uploaded|taken|self-published|flickr|panoramio) |known ids|listed buildings|wiki loves|wikidata|license|licence|reviewed/i;

// Names of places and countries with a word of the first list: «Old Man of Storr», «People's Republic of China»
const NOT_PEOPLE = /\b(?:old man|isle of man|people['’]s republic)\b/gi;

function wordsOf(text: string): string[] {
    return text
        .replace(NOT_PEOPLE, ' ')
        .toLowerCase()
        .split(/[^\p{L}]+/u)
        .flatMap((word) => [word, word.replace(/s$/, ''), word.replace(/es$/, '')]);
}

// The name alone is known before the request for the details of a file
export const isOffSubject = (name: string) => wordsOf(name).some((word) => WRONG.has(word));

// null: the photo is about something else, or its words do not say what is on it
export function photoSubject(name: string, categories: readonly string[]): PhotoSubject | null {
    const texts = [
        name,
        // «Mountains by John Hill»: the name of the author says nothing about the picture
        ...categories
            .filter((category) => !ABOUT_FILE.test(category))
            .map((category) => category.replace(/ by .*/i, '')),
    ];
    if (texts.some(isOffSubject)) {
        return null;
    }
    const found = texts.flatMap(wordsOf);
    if (
        texts.some((text) => SCENERY_PHRASE.test(text)) ||
        found.some((word) => SCENERY.has(word) || SCENERY_ENDING.test(word))
    ) {
        return 'scenery';
    }
    return found.some((word) => LANDMARK.has(word) || LANDMARK_ENDING.test(word)) ? 'landmark' : null;
}
