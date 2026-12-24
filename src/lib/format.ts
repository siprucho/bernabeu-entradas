const euro = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const int = new Intl.NumberFormat('es-ES', { useGrouping: 'always' })
const tz = 'Europe/Madrid'
const long = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: tz })
const short = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: tz })
const time = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: tz })

export const formatPrice = (n: number) => euro.format(n)
export const formatInt = (n: number) => int.format(n)
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const formatDate = (iso: string) => capitalize(long.format(new Date(iso)))
export const formatShortDate = (iso: string) => short.format(new Date(iso))
export const formatTime = (iso: string) => time.format(new Date(iso))
export const plural = (n: number, one: string, many: string) => `${formatInt(n)} ${n === 1 ? one : many}`
