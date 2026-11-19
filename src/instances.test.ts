// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { buildRecord, clientLabel, instanceFile } from './instances.js';

describe('instances', () => {
    it('buildRecord fills fields and omits empty client', () => {
        const r = buildRecord({ pid: 5, parentPid: 1, enabled: true, now: new Date('2026-01-01T00:00:00Z') });
        expect(r).toEqual({ pid: 5, parentPid: 1, startedAt: '2026-01-01T00:00:00.000Z', enabled: true });
        expect(buildRecord({ pid: 5, parentPid: 1, enabled: false, client: 'cursor 1.0' }).client).toBe('cursor 1.0');
    });

    it('clientLabel prefers env override, then name+version', () => {
        expect(clientLabel({ name: 'claude-ai', version: '0.1' }, 'desktop-agent-cli')).toBe('desktop-agent-cli');
        expect(clientLabel({ name: 'claude-ai', version: '0.1' })).toBe('claude-ai 0.1');
        expect(clientLabel({ name: 'cursor' })).toBe('cursor');
        expect(clientLabel(null)).toBeUndefined();
    });

    it('instanceFile is <dir>/<pid>.json', () => {
        expect(instanceFile(42, 'C:/x/instances').replace(/\\/g, '/')).toBe('C:/x/instances/42.json');
    });
});
