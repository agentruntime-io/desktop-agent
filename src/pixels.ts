// SPDX-License-Identifier: Apache-2.0
/** Convert a top-down 32bpp BGRA buffer (GDI DIB) to opaque RGBA. Alpha is forced to 255: PrintWindow leaves it at 0. */
export function bgraToRgba(src: Buffer): Buffer {
    const out = Buffer.allocUnsafe(src.length);
    for (let i = 0; i + 3 < src.length; i += 4) {
        out[i] = src[i + 2]!;
        out[i + 1] = src[i + 1]!;
        out[i + 2] = src[i]!;
        out[i + 3] = 255;
    }
    return out;
}

/** True when every pixel is (near) one colour: a PrintWindow that produced nothing useful (e.g. minimised or protected content). */
export function isBlankRgba(buf: Buffer, tolerance = 2): boolean {
    if (buf.length < 4) return true;
    const r = buf[0]!, g = buf[1]!, b = buf[2]!;
    const step = Math.max(4, Math.floor(buf.length / 4 / 2000) * 4);
    for (let i = 0; i + 3 < buf.length; i += step) {
        if (Math.abs(buf[i]! - r) > tolerance || Math.abs(buf[i + 1]! - g) > tolerance || Math.abs(buf[i + 2]! - b) > tolerance) {
            return false;
        }
    }
    return true;
}
