// SPDX-License-Identifier: Apache-2.0
export type WindowCaptureCode = 'window_not_found' | 'window_minimized' | 'window_blank' | 'capture_failed';

/** Expected window-capture failures; surfaced as structured errors with a hint instead of `internal`. */
export class WindowCaptureError extends Error {
    constructor(
        readonly code: WindowCaptureCode,
        message: string,
        readonly hint: string
    ) {
        super(message);
        this.name = 'WindowCaptureError';
    }
}
