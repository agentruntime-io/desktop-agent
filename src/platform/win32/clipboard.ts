// SPDX-License-Identifier: Apache-2.0
import { execFileSync } from 'node:child_process';

/** Set clipboard text via PowerShell (UTF-8 safe via base64). */
export function setClipboardText(text: string): void {
    const b64 = Buffer.from(text, 'utf8').toString('base64');
    execFileSync(
        'powershell',
        [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            `[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${b64}')) | Set-Clipboard`
        ],
        { windowsHide: true, timeout: 10_000 }
    );
}

/**
 * Read clipboard text via PowerShell. The text is round-tripped through base64 because PowerShell writes
 * stdout in the console code page (non-ASCII text such as "é世界" comes back as "?") and appends a newline.
 */
export function getClipboardText(): string {
    const out = execFileSync(
        'powershell',
        [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            '$t = Get-Clipboard -Raw; if ($null -eq $t) { $t = "" }; ' +
                '[Console]::Out.Write([System.Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($t)))'
        ],
        { encoding: 'utf8', windowsHide: true, timeout: 10_000 }
    );
    return Buffer.from((out ?? '').trim(), 'base64').toString('utf8');
}
