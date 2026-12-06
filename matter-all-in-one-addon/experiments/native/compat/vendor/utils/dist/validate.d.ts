/** Derived from @matterbridge/utils@3.11.6 dist/validate.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
export declare function isValidIpv4Address(ipv4Address: string): boolean;
export declare function isValidNumber(value: unknown, min?: number, max?: number): value is number;
export declare function isValidInteger(value: unknown, min?: number, max?: number): value is number;
export declare function isValidBoolean(value: unknown): value is boolean;
export declare function isValidString(value: unknown, minLength?: number, maxLength?: number): value is string;
export declare function isValidRegExp(value: unknown): value is RegExp;
export declare function isValidObject(value: unknown, minLength?: number, maxLength?: number): value is object;
export declare function isValidArray(value: unknown, minLength?: number, maxLength?: number): value is unknown[];
export declare function isValidNull(value: unknown): value is null;
export declare function isValidUndefined(value: unknown): value is undefined;
export declare function isValidPromise(value: unknown): value is Promise<unknown>;
export declare function parseVersionString(versionString: string): number | undefined;
