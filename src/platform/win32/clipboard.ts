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

/** Read clipboard text via PowerShell. */
export function getClipboardText(): string {
    const out = execFileSync(
        'powershell',
        ['-NoProfile', '-NonInteractive', '-Command', 'Get-Clipboard -Raw'],
        { encoding: 'utf8', windowsHide: true, timeout: 10_000 }
    );
    return out ?? '';
}
