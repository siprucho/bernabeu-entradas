import { HttpTicketingApi } from './httpApi'
import { MockTicketingApi } from './mockApi'
import type { TicketingApi } from './types'

const url = import.meta.env.VITE_TICKETING_API_URL as string | undefined

export const isSimulated = !url
export const ticketing: TicketingApi = url ? new HttpTicketingApi(url.replace(/\/$/, '')) : new MockTicketingApi()
