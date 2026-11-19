// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import path from 'node:path';
import { desktopHome } from './config.js';

export type InstanceRecord = {
    pid: number;
    parentPid: number;
    startedAt: string;
    enabled: boolean;
    client?: string;
};

export function instancesDir(): string {
    return path.join(desktopHome(), 'instances');
}

export function instanceFile(pid: number, dir = instancesDir()): string {
    return path.join(dir, `${pid}.json`);
}

/** Pure: build the record written for this process. */
export function buildRecord(init: {
    pid: number;
    parentPid: number;
    enabled: boolean;
    client?: string;
    now?: Date;
}): InstanceRecord {
    return {
        pid: init.pid,
        parentPid: init.parentPid,
        startedAt: (init.now ?? new Date()).toISOString(),
        enabled: init.enabled,
        ...(init.client ? { client: init.client } : {})
    };
}

/** Pure: "name vX" label from MCP clientInfo (or the CLI env override). */
export function clientLabel(info?: { name?: string; version?: string } | null, envClient?: string): string | undefined {
    if (envClient?.trim()) return envClient.trim();
    if (!info?.name) return undefined;
    return info.version ? `${info.name} ${info.version}` : info.name;
}

/**
 * Registers this MCP server process so `desktop-agent status` can list connected hosts. Best effort: any failure
 * is swallowed because registration must never affect the server. Returns update/remove callbacks.
 */
export function registerInstance(init: { enabled: boolean; client?: string }): {
    update: (client?: string) => void;
    remove: () => void;
} {
    const dir = instancesDir();
    const file = instanceFile(process.pid, dir);
    let record = buildRecord({ pid: process.pid, parentPid: process.ppid, enabled: init.enabled, client: init.client });
    const write = (): void => {
        try {
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(file, JSON.stringify(record, null, 2));
        } catch {
            /* best effort */
        }
    };
    write();
    return {
        update: (client) => {
            if (client) record = { ...record, client };
            write();
        },
        remove: () => {
            try {
                fs.unlinkSync(file);
            } catch {
                /* already gone */
            }
        }
    };
}
