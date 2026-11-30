import { useState } from 'react'
import { profileKeyForUser, profileStorageKey } from '../lib/storage'

function loadName(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}

export function useProfile(userId?: string, initialName = 'friend') {
  const key = userId ? profileKeyForUser(userId) : profileStorageKey
  const [name, setName] = useState(() => loadName(key, initialName || 'friend'))
  const [storageWarning, setStorageWarning] = useState(false)

  function saveName(value: string) {
    const nextName = value.trim() || 'friend'
    setName(nextName)

    try {
      localStorage.setItem(key, nextName)
      setStorageWarning(false)
    } catch {
      setStorageWarning(true)
    }
  }

  return { name, saveName, storageWarning }
}
