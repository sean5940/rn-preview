/**
 * Stands in for `react-native-fs`, which reads and writes files through native code.
 *
 * The preview has no file system to talk to, so every call resolves to nothing and the directory
 * constants are fixed paths. An empty stub is not enough: its entry file builds the exports at
 * runtime, so no names can be read from it and `import { CachesDirectoryPath }` finds nothing.
 */
const noop = async (): Promise<undefined> => undefined;

export const CachesDirectoryPath = '/caches';
export const DocumentDirectoryPath = '/documents';
export const TemporaryDirectoryPath = '/tmp';
export const ExternalDirectoryPath = '/external';
export const ExternalStorageDirectoryPath = '/external-storage';
export const DownloadDirectoryPath = '/downloads';
export const LibraryDirectoryPath = '/library';
export const MainBundlePath = '/bundle';
export const PicturesDirectoryPath = '/pictures';

export const exists = async (): Promise<boolean> => false;
export const stat = noop;
export const readFile = noop;
export const writeFile = noop;
export const unlink = noop;
export const mkdir = noop;
export const copyFile = noop;
export const moveFile = noop;
export const readDir = async (): Promise<never[]> => [];
export const downloadFile = () => ({ jobId: 0, promise: Promise.resolve({ statusCode: 200, bytesWritten: 0 }) });

export default {
    CachesDirectoryPath,
    DocumentDirectoryPath,
    TemporaryDirectoryPath,
    ExternalDirectoryPath,
    ExternalStorageDirectoryPath,
    DownloadDirectoryPath,
    LibraryDirectoryPath,
    MainBundlePath,
    PicturesDirectoryPath,
    exists,
    stat,
    readFile,
    writeFile,
    unlink,
    mkdir,
    copyFile,
    moveFile,
    readDir,
    downloadFile,
};
