export type AccountSpace = {
  id: string
  name: string
  role: string
  groupNo: number | null
}

export type AccountMe = {
  accountId: string
  displayName: string
  spaces: AccountSpace[]
  currentSpaceId: string | null
  superAdmin: boolean
  spaceAdmin: boolean
}

export function errorMessage(err: any, fallback = '请求失败，请稍后重试'): string {
  return String(err?.data?.message || err?.message || fallback)
}

export function useAccount() {
  const me = useState<AccountMe | null>('account-me', () => null)
  const ready = useState<boolean>('account-ready', () => false)

  const refresh = async () => {
    try {
      const res = await $fetch<{ ok: boolean; data: AccountMe | null }>('/api/account/me')
      me.value = res?.data ?? null
    } catch {
      me.value = null
    } finally {
      ready.value = true
    }
  }

  const logout = async () => {
    try {
      await $fetch('/api/account/logout', { method: 'POST' })
    } finally {
      me.value = null
    }
  }

  const switchSpace = async (spaceId: string) => {
    const res = await $fetch<{ ok: boolean; data: AccountMe }>('/api/account/spaces/switch', {
      method: 'POST',
      body: { spaceId }
    })
    me.value = res.data
    return res.data
  }

  return { me, ready, refresh, logout, switchSpace }
}
