import { Project } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { findLiteralHints } from '../src/analyzeComponent.ts';
import { toMockLiteral } from '../src/mockLiteral.ts';

const sourceOf = (text: string) =>
    new Project({ useInMemoryFileSystem: true, compilerOptions: { strict: true } }).createSourceFile('a.tsx', text);

describe('findLiteralHints', () => {
    it('reads the string a field is compared against, on either side', () => {
        const file = sourceOf(`
            declare const images: { group: string }[];
            declare const faq: { kind: string };
            images.filter((image) => image.group === 'introduce');
            if ('notice' !== faq.kind) {}
            images.filter((image) => image.group === 'later');
        `);

        expect(Object.fromEntries(findLiteralHints([file]))).toEqual({ group: 'introduce', kind: 'notice' });
    });
});

describe('toMockLiteral', () => {
    const typeOf = (declaration: string) =>
        sourceOf(`${declaration}\ndeclare const value: T;`).getVariableDeclarationOrThrow('value').getType();

    it('fills a hinted string field with the literal the component looks for', () => {
        const literal = toMockLiteral(
            typeOf('type T = { group: string; id: string }[];'),
            '',
            0,
            new Map([['group', 'introduce']]),
        );

        expect(literal).toContain("group: 'introduce'");
        expect(literal).toContain("id: 'string'");
    });

    it('gives sizes and image addresses values that show up on screen', () => {
        const literal = toMockLiteral(
            typeOf('type T = { uri: string; width: number; height: number; count: number };'),
        );

        expect(literal).toMatch(/uri: 'data:image\/svg\+xml,/);
        expect(literal).toContain('width: 360');
        expect(literal).toContain('height: 240');
        expect(literal).toContain('count: 0');
    });
});
