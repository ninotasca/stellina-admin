const themeStorageKey = 'unoventi.stellina.theme'

export function storedDarkTheme() {
  try { return window.localStorage.getItem(themeStorageKey) === 'dark' }
  catch { return false }
}

export function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  try { window.localStorage.setItem(themeStorageKey, dark ? 'dark' : 'light') }
  catch { /* Theme switching also works without local storage. */ }
}
