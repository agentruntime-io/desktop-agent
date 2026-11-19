// SPDX-License-Identifier: Apache-2.0
import koffi from 'koffi';

/** Shared user32 bindings — koffi type names must be registered once per process. */
export const user32 = koffi.load('user32.dll');

export const POINT = koffi.struct('POINT', {
    x: 'long',
    y: 'long'
});

export const RECT = koffi.struct('RECT', {
    left: 'long',
    top: 'long',
    right: 'long',
    bottom: 'long'
});
