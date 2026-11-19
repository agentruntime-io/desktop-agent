// SPDX-License-Identifier: Apache-2.0
import koffi from 'koffi';
import { formatGuid, isNilGuid } from '../../guid.js';

// IVirtualDesktopManager (documented, stable): AA509086-5CA9-4C25-8F95-589D3C07B48A / a5cd92ff-29be-454c-8d04-d82879fb3f1b
const ole32 = koffi.load('ole32.dll');
const GUID = koffi.struct('DA_GUID', { d1: 'uint32', d2: 'uint16', d3: 'uint16', d4: koffi.array('uint8', 8) });
const CoInitializeEx = ole32.func('int __stdcall CoInitializeEx(void *pvReserved, uint32 dwCoInit)');
const CoCreateInstance = ole32.func(
    'int __stdcall CoCreateInstance(DA_GUID *rclsid, void *pUnkOuter, uint32 dwClsContext, DA_GUID *riid, _Out_ void **ppv)'
);
const GetWindowDesktopIdProto = koffi.proto('int __stdcall DA_GetWindowDesktopId(void *self, intptr_t hwnd, _Out_ DA_GUID *id)');
const IsOnCurrentProto = koffi.proto('int __stdcall DA_IsWindowOnCurrentVirtualDesktop(void *self, intptr_t hwnd, _Out_ int *on)');

function guid(d1: number, d2: number, d3: number, d4: number[]): { d1: number; d2: number; d3: number; d4: number[] } {
    return { d1, d2, d3, d4 };
}
const CLSID_VDM = guid(0xaa509086, 0x5ca9, 0x4c25, [0x8f, 0x95, 0x58, 0x9d, 0x3c, 0x07, 0xb4, 0x8a]);
const IID_VDM = guid(0xa5cd92ff, 0x29be, 0x454c, [0x8d, 0x04, 0xd8, 0x28, 0x79, 0xfb, 0x3f, 0x1b]);

type Manager = {
    desktopId: (hwnd: number) => string | null;
    onCurrent: (hwnd: number) => boolean | null;
};
let manager: Manager | null | undefined;

function load(): Manager | null {
    if (manager !== undefined) return manager;
    manager = null;
    try {
        CoInitializeEx(null, 0x2); // COINIT_APARTMENTTHREADED; S_FALSE / RPC_E_CHANGED_MODE are fine
        const out: unknown[] = [null];
        const hr = CoCreateInstance(CLSID_VDM, null, 0x1 | 0x4, IID_VDM, out);
        if (hr !== 0 || !out[0]) return manager;
        const self = out[0];
        const vtbl = koffi.decode(self, 'void *') as unknown;
        const slots = koffi.decode(vtbl, 'void *', 6) as unknown[]; // 0-2 IUnknown, 3 IsOnCurrent, 4 GetWindowDesktopId
        const isOnCurrent = koffi.decode(slots[3], IsOnCurrentProto) as (s: unknown, h: number, o: number[]) => number;
        const getId = koffi.decode(slots[4], GetWindowDesktopIdProto) as (s: unknown, h: number, o: unknown) => number;
        manager = {
            desktopId: (hwnd) => {
                const g = { d1: 0, d2: 0, d3: 0, d4: new Array(8).fill(0) };
                if (getId(self, hwnd, g) !== 0) return null;
                const s = formatGuid(g);
                return isNilGuid(s) ? null : s;
            },
            onCurrent: (hwnd) => {
                const o = [0];
                return isOnCurrent(self, hwnd, o) === 0 ? o[0] !== 0 : null;
            }
        };
    } catch {
        manager = null;
    }
    return manager;
}

/** Virtual-desktop info for a window; both fields undefined when the API is unavailable. */
export function windowDesktop(hwnd: number): { desktopId?: string; onCurrentDesktop?: boolean } {
    const m = load();
    if (!m) return {};
    const id = m.desktopId(hwnd);
    const cur = m.onCurrent(hwnd);
    return { ...(id ? { desktopId: id } : {}), ...(cur === null ? {} : { onCurrentDesktop: cur }) };
}
