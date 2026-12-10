import { useEffect, useState } from 'react'

/** useState that remembers its value in localStorage (device-only preferences). */
export function useStoredState<T extends string | number>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key)
    if (stored === null) return initial
    return (typeof initial === 'number' ? (Number(stored) as T) : (stored as T))
  })
  useEffect(() => {
    localStorage.setItem(key, String(value))
  }, [key, value])
  return [value, setValue] as const
}
