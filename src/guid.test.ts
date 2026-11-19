// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { formatGuid, isNilGuid } from './guid.js';

describe('guid', () => {
    it('formats like Windows prints GUIDs', () => {
        const s = formatGuid({ d1: 0xc51e12c0, d2: 0xcca6, d3: 0x47f4, d4: [0x9a, 0x6b, 0xe8, 0x6c, 0x74, 0xcd, 0x1e, 0x97] });
        expect(s).toBe('c51e12c0-cca6-47f4-9a6b-e86c74cd1e97');
    });
    it('pads small values and handles negative int32 Data1', () => {
        expect(formatGuid({ d1: -1, d2: 1, d3: 2, d4: [0, 0, 0, 0, 0, 0, 0, 1] })).toBe('ffffffff-0001-0002-0000-000000000001');
        expect(isNilGuid(formatGuid({ d1: 0, d2: 0, d3: 0, d4: [0, 0, 0, 0, 0, 0, 0, 0] }))).toBe(true);
        expect(isNilGuid('c51e12c0-cca6-47f4-9a6b-e86c74cd1e97')).toBe(false);
    });
});
