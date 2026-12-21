import { setResponseStatus } from 'h3'
import type { H3Event } from 'h3'

export function apiFail(event: H3Event, status: number, message: string, code?: string) {
  setResponseStatus(event, status)
  return { ok: false as const, message, code: code || 'ERROR' }
}

export function apiOk<T>(data: T, message?: string) {
  return { ok: true as const, data, ...(message ? { message } : {}) }
}
