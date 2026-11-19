// SPDX-License-Identifier: Apache-2.0
/** Battleship-style grid cell encoding for deterministic screen clicks. */

export type GridOrigin = [number, number];

/** Column index 0 → A, 25 → Z, 26 → AA. */
export function columnIndexToLetters(index: number): string {
    let n = Math.max(0, Math.floor(index));
    let out = '';
    do {
        out = String.fromCharCode(65 + (n % 26)) + out;
        n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return out;
}

/** A → 0, B → 1, Z → 25, AA → 26. */
export function columnLettersToIndex(letters: string): number {
    const s = letters.trim().toUpperCase();
    if (!/^[A-Z]+$/.test(s)) {
        throw new Error(`Invalid column letters: ${letters}`);
    }
    let n = 0;
    for (let i = 0; i < s.length; i++) {
        n = n * 26 + (s.charCodeAt(i) - 64);
    }
    return n - 1;
}

/** Parse battleship cell id (e.g. C4) to center screen coordinates. Rows are 1-based. */
export function gridCellToCoords(
    cellId: string,
    step: number,
    origin: GridOrigin = [0, 0]
): { centerX: number; centerY: number; column: string; row: number } {
    const m = /^([A-Za-z]+)(\d+)$/.exec(cellId.trim());
    if (!m) {
        throw new Error(`Invalid grid cell id "${cellId}" — expected form like C4`);
    }
    const colIndex = columnLettersToIndex(m[1]!);
    const row = parseInt(m[2]!, 10);
    if (!Number.isFinite(row) || row < 1) {
        throw new Error(`Invalid grid row in "${cellId}"`);
    }
    const s = Math.max(10, step);
    const [ox, oy] = origin;
    const centerX = ox + colIndex * s + s / 2;
    const centerY = oy + (row - 1) * s + s / 2;
    return { centerX, centerY, column: columnIndexToLetters(colIndex), row };
}

/** Map screen coordinates to battleship cell id. */
export function coordsToGridCell(
    x: number,
    y: number,
    step: number,
    origin: GridOrigin = [0, 0]
): string {
    const s = Math.max(10, step);
    const [ox, oy] = origin;
    const colIndex = Math.max(0, Math.floor((x - ox) / s));
    const row = Math.max(1, Math.floor((y - oy) / s) + 1);
    return `${columnIndexToLetters(colIndex)}${row}`;
}
