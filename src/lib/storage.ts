/** Acceso tolerante al almacenamiento: en modo privado puede fallar y el juego debe seguir. */
function safely<T>(action: () => T): T | null {
  try {
    return action()
  } catch {
    return null
  }
}

export const readLocal = (key: string) => safely(() => localStorage.getItem(key))
export const writeLocal = (key: string, value: string) => void safely(() => localStorage.setItem(key, value))
export const readSession = (key: string) => safely(() => sessionStorage.getItem(key))
export const writeSession = (key: string, value: string) => void safely(() => sessionStorage.setItem(key, value))
