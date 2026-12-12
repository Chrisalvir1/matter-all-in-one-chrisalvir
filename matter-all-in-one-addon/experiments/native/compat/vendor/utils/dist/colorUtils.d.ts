/** Derived from @matterbridge/utils@3.11.7 dist/colorUtils.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
export interface RGB {
    r: number;
    g: number;
    b: number;
}
export interface XY {
    x: number;
    y: number;
}
export interface HSL {
    h: number;
    s: number;
    l: number;
}
export interface HSV {
    h: number;
    s: number;
    v: number;
}
export declare function hslColorToRgbColor(hue: number, saturation: number, luminance: number): RGB;
export declare function rgbColorToXYColor(rgb: RGB): XY;
export declare function xyColorToRgbColor(x: number, y: number, brightness?: number): RGB;
export declare function rgbColorToHslColor(rgb: RGB): HSL;
export declare function xyToHsl(x: number, y: number): HSL;
export declare function hsvColorToRgbColor(hue: number, saturation: number, value?: number): RGB;
export declare function rgbColorToHsvColor(rgb: RGB): HSV;
export declare function xyToHsv(x: number, y: number): HSV;
export declare function hsvToXy(hue: number, saturation: number): XY;
export declare function miredToKelvin(mired: number): number;
export declare const miredsToKelvin: typeof miredToKelvin;
export declare function kelvinToMired(kelvin: number): number;
export declare const kelvinToMireds: typeof kelvinToMired;
export declare function kelvinToRGB(kelvin: number): RGB;
