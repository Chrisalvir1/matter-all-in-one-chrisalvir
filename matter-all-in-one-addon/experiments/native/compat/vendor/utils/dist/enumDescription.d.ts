/** Derived from @matterbridge/utils@3.11.6 dist/enumDescription.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
type EnumValue = string | number;
export type EnumLike = Record<string, EnumValue>;
export interface EnumDescriptionOptions {
    fallback?: string;
}
export declare function getEnumDescription(enumType: EnumLike, value: EnumValue | null | undefined, options?: EnumDescriptionOptions): string;
export {};
