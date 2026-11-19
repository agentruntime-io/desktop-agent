// SPDX-License-Identifier: Apache-2.0
/** Format a Win32 GUID (Data1, Data2, Data3, Data4[8]) as the canonical lowercase 8-4-4-4-12 string. */
export function formatGuid(g: { d1: number; d2: number; d3: number; d4: ArrayLike<number> }): string {
    const h = (n: number, w: number): string => (n >>> 0).toString(16).padStart(w, '0');
    const d4 = Array.from(g.d4, (b) => h(b & 0xff, 2));
    return `${h(g.d1, 8)}-${h(g.d2, 4)}-${h(g.d3, 4)}-${d4.slice(0, 2).join('')}-${d4.slice(2, 8).join('')}`;
}

/** Zero GUID means "no desktop" (window on all desktops or API failure). */
export function isNilGuid(s: string): boolean {
    return /^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(s);
}
