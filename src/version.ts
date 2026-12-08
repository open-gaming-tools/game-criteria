// Set from the manifest at build time.
declare const __PACKAGE_VERSION__: string;

/** The package's version, so a consumer can report which catalog it runs. */
export const VERSION: string = __PACKAGE_VERSION__;
