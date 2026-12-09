import { afterEach, describe, expect, test, vi } from 'vitest';
import { observeSvgIdScope, scopeSvgIds } from '../src/svgIdScope.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';

const gradientBorder = (color: string): string => `
    <svg xmlns="${SVG_NS}">
        <defs>
            <linearGradient id="rotating"><stop stop-color="${color}" /></linearGradient>
        </defs>
        <path stroke="url(#rotating)" />
    </svg>`;

const mount = (html: string): HTMLElement => {
    const root = document.createElement('div');
    root.innerHTML = html;
    document.body.append(root);
    return root;
};

/** The colour a stroke is painted with, resolved the way a browser does: first id in the document. */
const paintedColor = (path: Element): string | null => {
    const id = /url\(#([^)]+)\)/.exec(path.getAttribute('stroke') ?? '')?.[1];
    if (id === undefined) return null;
    return document.getElementById(id)?.querySelector('stop')?.getAttribute('stop-color') ?? null;
};

describe('scopeSvgIds', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('two svgs that reuse an id are each painted with their own gradient', () => {
        const root = mount(gradientBorder('red') + gradientBorder('blue'));
        const [first, second] = root.querySelectorAll('path');
        expect(paintedColor(second)).toBe('red');

        scopeSvgIds(root);

        expect(paintedColor(first)).toBe('red');
        expect(paintedColor(second)).toBe('blue');
    });

    test('running it again changes nothing', () => {
        const root = mount(gradientBorder('red') + gradientBorder('blue'));
        scopeSvgIds(root);
        const once = root.innerHTML;

        scopeSvgIds(root);

        expect(root.innerHTML).toBe(once);
    });

    test('href, quoted url and style references follow the renamed id', () => {
        const root = mount(`
            <svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink">
                <clipPath id="clip"><rect /></clipPath>
                <g id="shape" clip-path="url('#clip')" style="mask: url(#clip)"></g>
                <use href="#shape" />
                <use xlink:href="#shape" />
            </svg>`);

        scopeSvgIds(root);

        const clipId = root.querySelector('clipPath')?.id;
        const group = root.querySelector('g');
        const [use, legacyUse] = root.querySelectorAll('use');
        expect(clipId).not.toBe('clip');
        expect(group?.getAttribute('clip-path')).toBe(`url('#${clipId}')`);
        expect(group?.getAttribute('style')).toContain(`url(#${clipId})`);
        expect(use.getAttribute('href')).toBe(`#${group?.id}`);
        expect(legacyUse.getAttribute('xlink:href')).toBe(`#${group?.id}`);
    });

    test('a reference to an id the svg does not define is not rewritten', () => {
        const root = mount(`
            <svg xmlns="${SVG_NS}"><defs><linearGradient id="own"></linearGradient></defs></svg>
            <svg xmlns="${SVG_NS}"><path stroke="url(#own)" fill="url(#elsewhere)" /></svg>`);

        scopeSvgIds(root);

        const path = root.querySelector('path');
        expect(root.querySelector('linearGradient')?.id).not.toBe('own');
        expect(path?.getAttribute('stroke')).toBe('url(#own)');
        expect(path?.getAttribute('fill')).toBe('url(#elsewhere)');
    });

    test('a nested svg shares the scope of the svg around it', () => {
        const root = mount(`
            <svg xmlns="${SVG_NS}">
                <defs><linearGradient id="outer"><stop stop-color="green" /></linearGradient></defs>
                <svg><path stroke="url(#outer)" /></svg>
            </svg>`);

        scopeSvgIds(root);

        expect(paintedColor(root.querySelector('path') as Element)).toBe('green');
    });
});

describe('observeSvgIdScope', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    test('an svg mounted later is scoped too', async () => {
        const root = mount(gradientBorder('red'));
        const stop = observeSvgIdScope(root);

        root.insertAdjacentHTML('beforeend', gradientBorder('blue'));

        await vi.waitFor(() => expect(paintedColor(root.querySelectorAll('path')[1])).toBe('blue'));
        stop();
    });

    test('a reference written after the definition was renamed is pointed at the renamed id', async () => {
        const root = mount(gradientBorder('red') + gradientBorder('blue'));
        const stop = observeSvgIdScope(root);
        const second = root.querySelectorAll('path')[1];

        second.setAttribute('stroke', 'url(#rotating)');

        await vi.waitFor(() => expect(paintedColor(second)).toBe('blue'));
        stop();
    });
});
