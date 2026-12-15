import React, { forwardRef } from 'react';
import { Image } from 'react-native';
import type { ImageProps } from 'react-native';

/**
 * Stands in for `@d11/react-native-fast-image`, drawing through React Native's `Image`.
 *
 * The package has no web implementation: it renders a native view that does not exist on the web,
 * so every remote image in a preview came out as an empty box of the right size.
 *
 * Only what callers reach for is kept: the source, the resize mode, `tintColor` and the load
 * callbacks. Priority and cache control mean nothing to a browser and are accepted and ignored.
 */

type Source = number | { uri?: string; headers?: Record<string, string> };

type Props = {
    source?: Source | undefined;
    resizeMode?: 'contain' | 'cover' | 'stretch' | 'center';
    tintColor?: string;
    style?: unknown;
    onLoad?: (event: unknown) => void;
    onLoadEnd?: () => void;
    onError?: () => void;
    children?: React.ReactNode;
    [key: string]: unknown;
};

const toImageSource = (source: Source | undefined) =>
    typeof source === 'number' || source === undefined ? source : { uri: source.uri, headers: source.headers };

// The props come from app code typed against the native package, so they are passed through untyped.
const FastImageBase = forwardRef<Image, Props>(({ source, tintColor, style, ...rest }, ref) => {
    const imageProps = {
        ...rest,
        source: toImageSource(source as Source | undefined),
        style: [style, tintColor === undefined ? undefined : { tintColor }],
    } as unknown as ImageProps;
    return <Image ref={ref} {...imageProps} />;
});

const FastImage = Object.assign(FastImageBase, {
    resizeMode: { contain: 'contain', cover: 'cover', stretch: 'stretch', center: 'center' } as const,
    priority: { low: 'low', normal: 'normal', high: 'high' } as const,
    cacheControl: { immutable: 'immutable', web: 'web', cacheOnly: 'cacheOnly' } as const,
    preload: (_sources: unknown[]) => undefined,
    clearMemoryCache: async () => undefined,
    clearDiskCache: async () => undefined,
});

export default FastImage;
