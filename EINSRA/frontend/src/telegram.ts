/// <reference path="./telegram.d.ts" />
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api'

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
      'Content-Type': 'application/json',
      'x-telegram-init-data': initData,
    },
  })
}
