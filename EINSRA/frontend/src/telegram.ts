/// <reference path="./telegram.d.ts" />
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

export function getTelegramInitData(): string {
  return window.Telegram?.WebApp?.initData ?? ''
}

export function telegramFetch(
  endpoint: string,
  options: RequestInit = {},
): Promise<Response> {
  const initData = getTelegramInitData()

  return fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...options.headers,
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      'x-telegram-init-data': initData,
    },
  })
}
