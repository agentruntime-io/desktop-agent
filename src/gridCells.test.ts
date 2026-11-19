// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
    columnIndexToLetters,
    columnLettersToIndex,
    coordsToGridCell,
    gridCellToCoords
} from './gridCells.js';

describe('gridCells', () => {
    it('round-trips column letters', () => {
        expect(columnIndexToLetters(0)).toBe('A');
        expect(columnIndexToLetters(2)).toBe('C');
        expect(columnLettersToIndex('C')).toBe(2);
    });

    it('decodes battleship cell to center coords', () => {
        const { centerX, centerY } = gridCellToCoords('C4', 100);
        expect(centerX).toBe(250);
        expect(centerY).toBe(350);
    });

    it('encodes coords to battleship cell', () => {
        expect(coordsToGridCell(250, 350, 100)).toBe('C4');
    });
});
