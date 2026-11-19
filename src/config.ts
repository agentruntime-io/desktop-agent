// SPDX-License-Identifier: Apache-2.0
/** Master gate: DESKTOP_AUTOMATION_ENABLED=1 required for mutating tools. */

export const ENABLED_ENV = 'DESKTOP_AUTOMATION_ENABLED';

export function desktopEnabled(): boolean {
    const v = process.env[ENABLED_ENV]?.trim().toLowerCase();
    return v === '1' || v === 'true' || v === 'yes';
}

export function desktopHome(): string {
    const raw = process.env['DESKTOP_AUTOMATION_HOME']?.trim();
    if (raw) return raw.replace(/\\/g, '/').replace(/\/+$/, '');
    const home = process.env['USERPROFILE'] ?? process.env['HOME'] ?? '.';
    return `${home}/.ar_desktop`.replace(/\\/g, '/');
}

export function isWindows(): boolean {
    return process.platform === 'win32';
}
