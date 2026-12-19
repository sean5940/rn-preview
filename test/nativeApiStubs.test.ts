import { describe, expect, test } from 'vitest';

/** Passed as a runtime string so only the bundler resolves it, the way the alias is used from app code. */
const importThroughAlias = (specifier: string): Promise<Record<string, unknown>> =>
    import(/* @vite-ignore */ specifier);

describe('native APIs the web build lacks', () => {
    test('react-native exposes ActionSheetIOS so calling it does not throw', async () => {
        const { ActionSheetIOS, default: ReactNative } = (await importThroughAlias('react-native')) as {
            ActionSheetIOS: { showActionSheetWithOptions: (options: object, callback: () => void) => unknown };
            default: { ActionSheetIOS: unknown };
        };

        expect(() => ActionSheetIOS.showActionSheetWithOptions({ options: [] }, () => undefined)).not.toThrow();
        expect(ReactNative.ActionSheetIOS).toBe(ActionSheetIOS);
    });

    test('react-native-fs resolves to a stub with named directory constants and calls that settle', async () => {
        const fs = (await importThroughAlias('react-native-fs')) as {
            CachesDirectoryPath: string;
            exists: (path: string) => Promise<boolean>;
            default: { DocumentDirectoryPath: string };
        };

        expect(fs.CachesDirectoryPath).toBe('/caches');
        expect(fs.default.DocumentDirectoryPath).toBe('/documents');
        await expect(fs.exists('/anything')).resolves.toBe(false);
    });
});
