import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from '../src/features/administration/AppShell'
import { CreateBookingAction } from '../src/features/commissions/CreateBookingAction'
import { AuthContext, type AuthContextValue } from '../src/platform/auth/auth-context'
import '../src/index.css'
import '../src/platform/ui/tailadmin.css'

export function Page() {
  return <h1>{useLocation().pathname}</h1>
}

const root = createRoot(document.getElementById('root')!)
const tick = () => new Promise(resolve => setTimeout(resolve, 40))
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message)
}
async function fit(width: number) {
  (window.frameElement as HTMLIFrameElement).width = String(width)
  await tick()
  // Finish the shell's sidebar margin transition under Chrome's virtual clock.
  for (const animation of document.querySelector('.ta-shell > div')?.getAnimations() ?? []) {
    if (animation instanceof CSSTransition && animation.transitionProperty === 'margin-left') animation.finish()
  }
  check(window.innerWidth === width, `Expected a ${width}px CSS viewport`)
}
const action = () => document.querySelector<HTMLAnchorElement>('header a[href="/bookings/new"]')!
function checkAction(width: number) {
  const link = action()
  check(link.innerText.trim() === (width < 1024 ? 'Booking' : 'Create New Booking'), `Label at ${width}px`)
  check(link.getBoundingClientRect().height === 44, `44px action at ${width}px`)
  check(link.getAttribute('aria-label') === 'Create New Booking' && link.title === 'Create New Booking', 'Stable accessibility metadata')
  check(link.querySelectorAll('svg').length === 1 &&
    link.querySelector('svg[aria-hidden="true"] path')?.getAttribute('d') === 'M12 5v14M5 12h14', 'One decorative plus at every width')
  check(getComputedStyle(link).backgroundColor === 'rgb(4, 120, 87)' &&
    getComputedStyle(link).color === 'rgb(255, 255, 255)', 'Green action with white text in both themes')
  const header = link.closest('header')!
  const logo = header.querySelector<HTMLElement>('.ta-wordmark')!
  const logoBox = logo.getBoundingClientRect()
  check(logoBox.right <= link.getBoundingClientRect().left,
    `No logo/action overlap at ${width}px: logo right ${logoBox.right}, action left ${link.getBoundingClientRect().left}`)
  // The existing wordmark scales between 88 and 104px with an unchanged aspect ratio.
  check(Math.abs(logoBox.width - Math.max(88, Math.min(width * 0.18, 104))) < 1,
    `Logo width unchanged at ${width}px: ${logoBox.width}`)
  check(Math.abs(logoBox.height - logoBox.width / 1.85) < 1, 'Logo aspect ratio unchanged')
  const controls = [...header.querySelectorAll<HTMLElement>('a, button')].filter(node => node.checkVisibility())
  for (let i = 0; i < controls.length; i++) {
    const box = controls[i].getBoundingClientRect()
    check(box.left >= 0 && box.right <= width, `Header control stays in viewport at ${width}px`)
    if (i) check(controls[i - 1].getBoundingClientRect().right <= box.left, `No header control overlap at ${width}px`)
  }
  check(document.documentElement.scrollWidth <= width, `No page overflow at ${width}px`)
}

async function run() {
  for (const path of ['/dashboard', '/commissions/list', '/invoices']) {
    flushSync(() => root.render(
      <AuthContext.Provider value={{ context: null } as AuthContextValue}>
        <MemoryRouter key={path} initialEntries={[path]}>
          <Routes><Route element={<AppShell />}><Route path="*" element={<Page />} /></Route></Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    ))
    await tick()
    for (const dark of [false, true]) {
      const toggle = document.querySelector<HTMLButtonElement>('.ta-theme-toggle')!
      if (document.documentElement.classList.contains('dark') !== dark) {
        flushSync(() => toggle.click())
      }
      check(document.documentElement.classList.contains('dark') === dark, 'Theme toggles')
      const link = action()
      link.focus()
      check(link.matches(':focus-visible') && getComputedStyle(link).outlineStyle !== 'none', 'Visible keyboard focus')
      for (const width of [320, 360, 374, 375, 390, 440, 768, 844, 1023, 1024, 1280, 1440, 1023]) {
        await fit(width)
        checkAction(width)
        check(action() === link && document.activeElement === link, 'Same focused link through live resize')
      }
    }
    flushSync(() => action().click())
    await tick()
    check(document.querySelector('main h1')?.textContent === '/bookings/new', 'Booking navigation from shared-header route')
  }
  // The form submission variant must retain its existing labels and disabled state.
  for (const saving of [false, true]) {
    flushSync(() => root.render(<CreateBookingAction type="submit" disabled={saving} saving={saving} />))
    const button = document.querySelector<HTMLButtonElement>('button')!
    check(button.type === 'submit' && button.disabled === saving &&
      button.textContent === (saving ? 'Creating…' : 'Create Booking'), 'Submit action unchanged')
  }
  document.getElementById('result')!.textContent = 'PASS: booking labels, height, themes, layout, focus, routes and navigation'
}
run().catch(error => { document.getElementById('result')!.textContent = `FAIL: ${error.message}` })
