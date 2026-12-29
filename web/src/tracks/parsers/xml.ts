// XML parsing for GPX and KML: the browser DOMParser (in Node unit tests, @xmldom/xmldom, src/test/node-dom.ts).

export function parseXml(text: string): Document | null {
    // Tag name prefixes → `prefix_name`, as in the old client: service files can have prefixes without an xmlns
    // declaration (gpxx:, gx:), and strict XML parsing fails on them. After this, look for `gx_Track`, not `gx:Track`.
    const unprefixed = text.replace(/<([^ >]+):([^ >]+)/gu, '<$1_$2');
    // A program or a mail client can break a line inside the address of a namespace. Safari and Chrome (161, but not
    // 156) then refuse the whole file, and the address does not matter here: remove the white space.
    const declared = unprefixed.replace(
        /\sxmlns(?::[^\s=]+)?\s*=\s*(?:"[^"]*"|'[^']*')/gu,
        (declaration) => ` ${declaration.replace(/\s+/gu, '')}`,
    );
    let dom: Document;
    try {
        dom = new DOMParser().parseFromString(declared, 'text/xml');
    } catch {
        return null;
    }
    // the browser does not throw, it inserts <parsererror> (Firefox as the root, Chromium inside the document)
    if (!dom.documentElement || dom.getElementsByTagName('parsererror').length > 0) {
        return null;
    }
    return dom;
}

export function elements(parent: Document | Element, tag: string): Element[] {
    return Array.from(parent.getElementsByTagName(tag));
}

// The text of the direct child: metadata has the name of the author deeper, and a folder has the names of its placemarks
export function childText(parent: Element, tag: string): string | null {
    return nodeText(Array.from(parent.childNodes).find((child) => child.nodeName === tag) as Element | undefined);
}

// Node text without child elements (xmlGetNodeText of the old client): text and CDATA of the direct children
export function nodeText(node: Element | undefined): string | null {
    if (!node) {
        return null;
    }
    return Array.from(node.childNodes)
        .map((child) => child.nodeValue ?? '')
        .join('');
}
