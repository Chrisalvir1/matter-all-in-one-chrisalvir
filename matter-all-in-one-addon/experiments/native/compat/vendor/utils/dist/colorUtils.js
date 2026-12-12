/** Derived from @matterbridge/utils@3.11.7 dist/colorUtils.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
export function hslColorToRgbColor(hue, saturation, luminance) {
    if (hue === 360) {
        hue = 0;
    }
    saturation /= 100;
    luminance /= 100;
    let r, g, b;
    if (saturation === 0) {
        r = g = b = luminance;
    }
    else {
        const hue2rgb = (p, q, t) => {
            if (t < 0) {
                t += 1;
            }
            if (t > 1) {
                t -= 1;
            }
            if (t < 1 / 6) {
                return p + (q - p) * 6 * t;
            }
            if (t < 1 / 2) {
                return q;
            }
            if (t < 2 / 3) {
                return p + (q - p) * (2 / 3 - t) * 6;
            }
            return p;
        };
        const q = luminance < 0.5 ? luminance * (1 + saturation) : luminance + saturation - luminance * saturation;
        const p = 2 * luminance - q;
        r = hue2rgb(p, q, hue / 360 + 1 / 3);
        g = hue2rgb(p, q, hue / 360);
        b = hue2rgb(p, q, hue / 360 - 1 / 3);
    }
    return {
        r: Math.ceil(r * 255),
        g: Math.ceil(g * 255),
        b: Math.ceil(b * 255),
    };
}
export function rgbColorToXYColor(rgb) {
    let r = rgb.r / 255;
    let g = rgb.g / 255;
    let b = rgb.b / 255;
    r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
    g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
    b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;
    r = r * 100;
    g = g * 100;
    b = b * 100;
    const X = r * 0.664511 + g * 0.154324 + b * 0.162028;
    const Y = r * 0.283881 + g * 0.668433 + b * 0.047685;
    const Z = r * 0.000088 + g * 0.07231 + b * 0.986039;
    const sum = X + Y + Z;
    if (sum === 0)
        return { x: 0.3227, y: 0.329 };
    let x = X / sum;
    let y = Y / sum;
    x = Math.round(x * 10000) / 10000;
    y = Math.round(y * 10000) / 10000;
    return { x, y };
}
export function xyColorToRgbColor(x, y, brightness = 254) {
    if (!Number.isFinite(x) || !Number.isFinite(y))
        return { r: 0, g: 0, b: 0 };
    y = Math.max(y, 1 / 65536);
    const z = 1.0 - x - y;
    const Y = (brightness / 254).toFixed(2);
    const X = (Number(Y) / y) * x;
    const Z = (Number(Y) / y) * z;
    let red = X * 1.656492 - Number(Y) * 0.354851 - Z * 0.255038;
    let green = -X * 0.707196 + Number(Y) * 1.655397 + Z * 0.036152;
    let blue = X * 0.051713 - Number(Y) * 0.121364 + Z * 1.01153;
    const max = Math.max(red, green, blue);
    if (max > 1.0) {
        red = red / max;
        green = green / max;
        blue = blue / max;
    }
    red = red <= 0.0031308 ? 12.92 * red : (1.0 + 0.055) * Math.pow(red, 1.0 / 2.4) - 0.055;
    green = green <= 0.0031308 ? 12.92 * green : (1.0 + 0.055) * Math.pow(green, 1.0 / 2.4) - 0.055;
    blue = blue <= 0.0031308 ? 12.92 * blue : (1.0 + 0.055) * Math.pow(blue, 1.0 / 2.4) - 0.055;
    red = Math.round(red * 255);
    green = Math.round(green * 255);
    blue = Math.round(blue * 255);
    const toByte = (value) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), 255) : 0);
    red = toByte(red);
    green = toByte(green);
    blue = toByte(blue);
    return { r: red, g: green, b: blue };
}
export function rgbColorToHslColor(rgb) {
    const r = rgb.r / 255;
    const g = rgb.g / 255;
    const b = rgb.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s;
    const l = (max + min) / 2;
    if (max === min) {
        h = s = 0;
    }
    else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r:
                h = (g - b) / d + (g < b ? 6 : 0);
                break;
            case g:
                h = (b - r) / d + 2;
                break;
            case b:
                h = (r - g) / d + 4;
                break;
        }
        h /= 6;
    }
    return {
        h: Math.round(h * 360),
        s: Math.round(s * 100),
        l: Math.round(l * 100),
    };
}
export function xyToHsl(x, y) {
    const rgb = xyColorToRgbColor(x, y);
    return rgbColorToHslColor(rgb);
}
export function hsvColorToRgbColor(hue, saturation, value = 100) {
    if (!Number.isFinite(hue) || !Number.isFinite(saturation) || !Number.isFinite(value))
        return { r: 0, g: 0, b: 0 };
    const h = (((hue % 360) + 360) % 360) / 60;
    const s = Math.min(Math.max(saturation, 0), 100) / 100;
    const v = Math.min(Math.max(value, 0), 100) / 100;
    const sector = Math.floor(h);
    const f = h - sector;
    const max = 255 * v;
    const p = 255 * v * (1 - s);
    const q = 255 * v * (1 - s * f);
    const t = 255 * v * (1 - s * (1 - f));
    const sectors = [
        [max, t, p],
        [q, max, p],
        [p, max, t],
        [p, q, max],
        [t, p, max],
        [max, p, q],
    ];
    const [r, g, b] = sectors[sector];
    const round = (channel) => Math.round(channel + 1e-9);
    return { r: round(r), g: round(g), b: round(b) };
}
export function rgbColorToHsvColor(rgb) {
    const r = rgb.r / 255;
    const g = rgb.g / 255;
    const b = rgb.b / 255;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = 0;
    if (d !== 0) {
        if (max === r)
            h = ((g - b) / d + 6) % 6;
        else if (max === g)
            h = (b - r) / d + 2;
        else
            h = (r - g) / d + 4;
    }
    return { h: h * 60, s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}
export function xyToHsv(x, y) {
    return rgbColorToHsvColor(xyColorToRgbColor(x, y));
}
export function hsvToXy(hue, saturation) {
    return rgbColorToXYColor(hsvColorToRgbColor(hue, saturation));
}
export function miredToKelvin(mired) {
    return Math.round(1000000 / mired);
}
export const miredsToKelvin = miredToKelvin;
export function kelvinToMired(kelvin) {
    return Math.round(1000000 / kelvin);
}
export const kelvinToMireds = kelvinToMired;
export function kelvinToRGB(kelvin) {
    kelvin = Math.max(1000, Math.min(40000, kelvin)) / 100;
    let r, g, b;
    if (kelvin <= 66) {
        r = 255;
    }
    else {
        r = kelvin - 60;
        r = 329.698727446 * Math.pow(r, -0.1332047592);
        r = Math.max(0, Math.min(255, r));
    }
    if (kelvin <= 66) {
        g = kelvin;
        g = 99.4708025861 * Math.log(g) - 161.1195681661;
        g = Math.max(0, Math.min(255, g));
    }
    else {
        g = kelvin - 60;
        g = 288.1221695283 * Math.pow(g, -0.0755148492);
        g = Math.max(0, Math.min(255, g));
    }
    if (kelvin >= 66) {
        b = 255;
    }
    else if (kelvin <= 19) {
        b = 0;
    }
    else {
        b = kelvin - 10;
        b = 138.5177312231 * Math.log(b) - 305.0447927307;
        b = Math.max(0, Math.min(255, b));
    }
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
}
