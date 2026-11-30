import { useState } from 'react'
import { profileStorageKey } from '../lib/storage'

function loadName() {
  try {
    return localStorage.getItem(profileStorageKey) || 'friend'
  } catch {
    return 'friend'
  }
}

export function useProfile() {
  const [name, setName] = useState(loadName)
  const [storageWarning, setStorageWarning] = useState(false)

  function saveName(value: string) {
    const nextName = value.trim() || 'friend'
    setName(nextName)

    try {
      localStorage.setItem(profileStorageKey, nextName)
      setStorageWarning(false)
    } catch {
      setStorageWarning(true)
    }
  }

  return { name, saveName, storageWarning }
}
