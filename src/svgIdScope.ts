/**
 * Keeps the ids inside one `<svg>` from being answered by another.
 *
 * On a device every `Svg` is its own native view, so `id='gradient'` and `url(#gradient)` only ever
 * meet inside that view. In a browser ids belong to the whole document, and a reference resolves to
 * the first element in the document carrying that id. A preview page draws many cells, so the same
 * component is on the page several times: an animated border asked for a blue gradient and was
 * painted with the red one of the copy drawn before it.
 *
 * Each outermost `<svg>` gets its own prefix. Ids defined inside it are renamed, and references
 * are rewritten only when they point at an id defined in that same `<svg>`. As on a device, a
 * reference no longer reaches a definition that sits in another `<svg>`.
 */

const SCOPE_ATTRIBUTE = 'data-preview-svg-scope';

/** `fill='url(#a)'`, `clip-path="url('#a')"`, and the same inside a `style` value. */
const URL_REFERENCE = /url\((['"]?)#([^'")]+)\1\)/g;

const HREF_ATTRIBUTES = ['href', 'xlink:href'];
const ID_LIST_ATTRIBUTES = ['aria-labelledby', 'aria-describedby'];

/**
 * Attributes that can carry a reference. Geometry and colour stops are left out on purpose: an
 * animation rewrites those every frame and they never hold an id.
 */
const REFERENCE_ATTRIBUTES = [
    'id',
    'fill',
    'stroke',
    'clip-path',
    'mask',
    'filter',
    'marker-start',
    'marker-mid',
    'marker-end',
    'style',
    ...HREF_ATTRIBUTES,
    ...ID_LIST_ATTRIBUTES,
];

let nextScope = 0;

const outermostSvg = (element: Element): Element | null => {
    let found: Element | null = null;
    for (let current: Element | null = element; current !== null; current = current.parentElement) {
        if (current.localName === 'svg') found = current;
    }
    return found;
};

const scopePrefix = (svg: Element): string => {
    const existing = svg.getAttribute(SCOPE_ATTRIBUTE);
    if (existing !== null) return existing;

    const prefix = `pv${nextScope}-`;
    nextScope += 1;
    svg.setAttribute(SCOPE_ATTRIBUTE, prefix);
    return prefix;
};

/** Renames the ids defined inside the svg and answers original id -> scoped id. */
const scopeDefinitions = (svg: Element, prefix: string): Map<string, string> => {
    const scopedByOriginal = new Map<string, string>();

    svg.querySelectorAll('[id]').forEach((element) => {
        const id = element.getAttribute('id') ?? '';
        if (id === '') return;
        if (id.startsWith(prefix)) {
            scopedByOriginal.set(id.slice(prefix.length), id);
            return;
        }
        scopedByOriginal.set(id, `${prefix}${id}`);
        element.setAttribute('id', `${prefix}${id}`);
    });

    return scopedByOriginal;
};

const rewriteReference = (name: string, value: string, scopedByOriginal: Map<string, string>): string => {
    if (HREF_ATTRIBUTES.includes(name)) {
        const scoped = value.startsWith('#') ? scopedByOriginal.get(value.slice(1)) : undefined;
        return scoped === undefined ? value : `#${scoped}`;
    }
    if (ID_LIST_ATTRIBUTES.includes(name)) {
        return value
            .split(/\s+/)
            .map((id) => scopedByOriginal.get(id) ?? id)
            .join(' ');
    }
    return value.replace(URL_REFERENCE, (match, quote: string, id: string) => {
        const scoped = scopedByOriginal.get(id);
        return scoped === undefined ? match : `url(${quote}#${scoped}${quote})`;
    });
};

const scopeReferences = (svg: Element, scopedByOriginal: Map<string, string>): void => {
    for (const element of [svg, ...svg.querySelectorAll('*')]) {
        for (const name of REFERENCE_ATTRIBUTES) {
            if (name === 'id') continue;
            const value = element.getAttribute(name);
            if (value === null || !value.includes('#')) continue;

            const rewritten = rewriteReference(name, value, scopedByOriginal);
            if (rewritten !== value) element.setAttribute(name, rewritten);
        }
    }
};

const scopeSvg = (svg: Element): void => {
    const scopedByOriginal = scopeDefinitions(svg, scopePrefix(svg));
    if (scopedByOriginal.size === 0) return;
    scopeReferences(svg, scopedByOriginal);
};

const svgsTouchedBy = (node: Element): Set<Element> => {
    const svgs = new Set<Element>();
    const containing = outermostSvg(node);
    if (containing !== null) svgs.add(containing);

    node.querySelectorAll('svg').forEach((svg) => {
        const outermost = outermostSvg(svg);
        if (outermost !== null) svgs.add(outermost);
    });
    return svgs;
};

/** Scopes every svg under the root. Running it again changes nothing. */
export const scopeSvgIds = (root: Element): void => {
    svgsTouchedBy(root).forEach(scopeSvg);
};

/**
 * Scopes what is in the cell now and whatever is mounted or re-pointed later. A gradient border
 * mounts after its layout is measured, and a re-render can write an unscoped id or reference back.
 * Only attributes that can hold a reference are watched, so an animation rewriting coordinates
 * every frame costs nothing.
 */
export const observeSvgIdScope = (root: Element): (() => void) => {
    scopeSvgIds(root);
    const observer = new MutationObserver((records) => {
        const svgs = new Set<Element>();
        for (const record of records) {
            if (record.type === 'attributes') {
                // `style` changes on plain views every animation frame, so only the walk up is paid.
                const containing = record.target instanceof Element ? outermostSvg(record.target) : null;
                if (containing !== null) svgs.add(containing);
                continue;
            }
            record.addedNodes.forEach((node) => {
                if (node instanceof Element) svgsTouchedBy(node).forEach((svg) => svgs.add(svg));
            });
        }
        svgs.forEach(scopeSvg);
    });
    observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: REFERENCE_ATTRIBUTES,
    });
    return () => observer.disconnect();
};
