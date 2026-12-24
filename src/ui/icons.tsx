import type { SVGProps } from 'react'

const I = (p: SVGProps<SVGSVGElement>) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p} />
)
export const Plus = () => <I><path d="M12 5v14M5 12h14" /></I>
export const Minus = () => <I><path d="M5 12h14" /></I>
export const Close = () => <I><path d="M6 6l12 12M18 6L6 18" /></I>
export const Back = () => <I><path d="M15 5l-7 7 7 7" /></I>
export const Forward = () => <I><path d="M9 5l7 7-7 7" /></I>
export const Eye = () => <I><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></I>
export const Sun = () => <I><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></I>
export const Moon = () => <I><path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z" /></I>
export const Recenter = () => <I><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /><circle cx="12" cy="12" r="1.6" /></I>
export const RoofOpen = () => <I><path d="M3 9h5M16 9h5M3 9v10M21 9v10M3 19h18" /><path d="M11 6L8 9l3 3M13 6l3 3-3 3" transform="translate(0 -3)" /></I>
export const RoofClosed = () => <I><path d="M3 9c5-3.5 13-3.5 18 0M3 9v10M21 9v10M3 19h18" /></I>
