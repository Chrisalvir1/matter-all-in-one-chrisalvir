/** Derived from @matterbridge/utils@3.11.6 dist/commandLine.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
export declare function hasParameter(name: string): boolean;
export declare function hasAnyParameter(...params: string[]): boolean;
export declare function getParameter(name: string): string | undefined;
export declare function getIntParameter(name: string): number | undefined;
export declare function getIntArrayParameter(name: string): number[] | undefined;
export declare function getStringArrayParameter(name: string): string[] | undefined;
