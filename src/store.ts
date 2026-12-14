import { useCallback, useState } from 'react'

/** Keeps a value in the browser's localStorage, so the demo remembers your changes. Nothing leaves your device. */
export function useStored<T>(key: string, init: () => T): [T, (next: T | ((prev: T) => T)) => void, () => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw) return JSON.parse(raw) as T
    } catch { /* damaged or blocked storage: fall back to the demo data */ }
    return init()
  })
  const save = (v: T) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode: keep it in memory only */ } }
  const set = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      save(v)
      return v
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const reset = useCallback(() => { const v = init(); save(v); setValue(v) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return [value, set, reset]
}
