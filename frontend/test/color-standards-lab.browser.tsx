import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import ColorStandardsLab from '../src/features/administration/ColorStandardsLab'
import '../src/index.css'
import '../src/platform/ui/tailadmin.css'

function check(value: unknown, message: string): asserts value { if (!value) throw new Error(message) }
const result = document.getElementById('result')!
const tick = () => new Promise(resolve => setTimeout(resolve, 30))

function select(label: string, value: string) {
  const field = [...document.querySelectorAll('label')].find(labelNode => labelNode.querySelector('span')?.textContent === label)
  const input = field?.querySelector('select')
  check(input, `Missing ${label} control`)
  flushSync(() => { input.value = value; input.dispatchEvent(new Event('change', { bubbles: true })) })
}

function click(label: string) {
  const button = [...document.querySelectorAll('button')].find(node => node.textContent === label)
  check(button, `Missing ${label} button`)
  flushSync(() => button.click())
}

function contrast(foreground: string, background: string) {
  const context = document.createElement('canvas').getContext('2d')!
  const luminance = (color: string) => {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map(value => {
      const rgb = value / 255
      return rgb <= 0.04045 ? rgb / 12.92 : ((rgb + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const light = luminance(foreground)
  const dark = luminance(background)
  return (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05)
}

const transparent = 'rgba(0, 0, 0, 0)'

function checkExceptionChips(preview: HTMLElement, expected: string[]) {
  const shown = new Set<string>()
  for (const status of preview.querySelectorAll('.color-lab-status')) {
    const label = status.textContent ?? ''
    const { backgroundColor, color } = getComputedStyle(status)
    const tinted = backgroundColor !== transparent
    const dot = status.querySelector('.color-lab-dot')!
    check(tinted === expected.includes(label), `${preview.dataset.status} ${label} has unexpected fill ${backgroundColor}`)
    check((getComputedStyle(dot).display !== 'none') === tinted, `${label} must show a dot only inside exception chips`)
    if (tinted) {
      check(contrast(color, backgroundColor) >= 4.5, `${label} must be readable on its soft fill`)
      shown.add(label)
    }
  }
  check(shown.size === expected.length, 'The preview must show each expected exception chip')
}

async function run() {
  const root = createRoot(document.getElementById('root')!)
  flushSync(() => root.render(<MemoryRouter initialEntries={['/experimental/color-standards?palette=quiet-teal-exception-chips']}>
    <main className="ta-shell"><ColorStandardsLab /></main>
  </MemoryRouter>))
  const picker = document.querySelector<HTMLSelectElement>('select')!
  const options = [...picker.options]
  check(options.length === 11 && picker.value === 'quiet-teal-exception-chips', 'All eleven palettes and the exception preview deep link must be available')

  const preview = document.querySelector<HTMLElement>('.color-lab-preview')!
  const frame = window.frameElement as HTMLIFrameElement
  for (const width of [1440, 320]) {
    frame.width = String(width)
    await tick()
    for (const option of options) {
      select('Palette', option.value)
      await tick()
      check(document.querySelector('[aria-label="Palette trade-offs"] h2')?.textContent === option.textContent,
        `${option.value} must render after switching palettes`)
      for (const theme of ['light', 'dark']) {
        select('Preview theme', theme)
        check(preview.dataset.theme === theme, 'The preview must switch independently to the selected theme')
        for (const screen of ['Home', 'Search bookings', 'Booking detail', 'Commissions']) {
          click(screen)
          check(preview.getAttribute('aria-label') === `${screen} preview`, 'The selected sample screen must render')
          check(document.documentElement.scrollWidth <= width + 1, `${option.value} ${theme} ${screen} overflows at ${width}px`)
          const primary = preview.querySelector('.color-lab-primary')
          if (primary) {
            const style = getComputedStyle(primary)
            check(contrast(style.color, style.backgroundColor) >= 4.5, `${option.value} ${theme} primary text contrast`)
          }
          const panel = preview.querySelector('.color-lab-panel')!
          const panelBackground = getComputedStyle(panel).backgroundColor
          const status = panel.querySelector('.color-lab-status')
          if (status) {
            const { color, backgroundColor } = getComputedStyle(status)
            check(contrast(color, backgroundColor === 'rgba(0, 0, 0, 0)' ? panelBackground : backgroundColor) >= 4.5,
              `${option.value} ${theme} status label contrast`)
          }
          const link = panel.querySelector('.color-lab-link')
          if (link) {
            const style = getComputedStyle(link)
            check(contrast(style.color, panelBackground) >= 4.5 && style.textDecorationLine.includes('underline'),
              `${option.value} ${theme} booking links must look like links and be readable`)
          }
          const context = panel.querySelector('.color-lab-context')
          if (context) {
            const { color, backgroundColor } = getComputedStyle(context)
            check(contrast(color, backgroundColor === 'rgba(0, 0, 0, 0)' ? panelBackground : backgroundColor) >= 4.5,
              `${option.value} ${theme} comment text contrast`)
          }
        }
      }
    }
  }

  click('Home')
  click('Harbor leadership retreat')
  check(preview.querySelector('h2')?.textContent === 'Harbor leadership retreat', 'Home records must open the booking preview')
  preview.querySelector<HTMLElement>('summary.color-lab-context')?.click()
  check(preview.querySelector('details[open]')?.textContent?.includes('Hotel confirmed'), 'Comments must open locally')
  click('Save changes')
  check(preview.querySelector('[role="status"]')?.textContent?.includes('No records changed'), 'Saving in the preview must be simulated')
  click('Commissions')
  check([...preview.querySelectorAll('.color-lab-legend li')].map(item => item.textContent).join(',') === 'Paid,Invoiced,Booked,Tentative,Prospect',
    'The chart must preserve the canonical Commission Tracker stage order')
  select('Palette', 'quiet-teal')
  await tick()
  const legendColors = () => [...preview.querySelectorAll('.color-lab-legend li span')].map(swatch => getComputedStyle(swatch).backgroundColor).join(';')
  const baselineColors = legendColors()
  select('Palette', 'quiet-teal-exception-chips')
  await tick()
  check(legendColors() === baselineColors, 'The exception palette must match Quiet Teal chart colors')

  for (const theme of ['light', 'dark']) {
    select('Preview theme', theme)
    click('Home')
    checkExceptionChips(preview, ['Needs Invoice', 'Needs Attention'])
    click('Search bookings')
    checkExceptionChips(preview, ['Needs Invoice', 'Awaiting Payment', 'Needs Attention'])
    for (const type of ['Hotel', 'Air']) {
      const icon = preview.querySelector(`.color-lab-line-type[title="${type}"]`)
      const label = icon?.querySelector('.sr-only')
      check(icon?.querySelector('svg') && label?.textContent === type && getComputedStyle(label).position === 'absolute',
        `${type} must have an icon, a tooltip, and a visually hidden name`)
    }
    check([...preview.querySelectorAll('.color-lab-line-type')].some(type => type.textContent === 'DMC' && !type.querySelector('.sr-only')),
      'DMC must keep its visible label')

    click('Juniper annual summit')
    checkExceptionChips(preview, ['Needs Attention'])
    check([...preview.querySelectorAll('.color-lab-line-type')].every(type => !type.querySelector('.sr-only')),
      'Booking detail must show the line type labels')
    const empty = preview.querySelector<HTMLElement>('summary.color-lab-context')!
    const emptyStyle = getComputedStyle(empty)
    check(emptyStyle.backgroundColor === transparent && emptyStyle.borderColor === transparent,
      'Empty comments must have a transparent background and border')
    check(empty.getAttribute('aria-label') === 'Comments, none yet' && empty.getBoundingClientRect().width >= 40 && empty.getBoundingClientRect().height >= 40,
      'Empty comments must retain an accessible name and hit area')
    check([...empty.querySelectorAll('.color-lab-comment-label, .color-lab-count')].every(label => getComputedStyle(label).display === 'none'),
      'Empty comments must show only the icon')
    check(contrast(emptyStyle.color, getComputedStyle(empty.closest('.color-lab-panel')!).backgroundColor) >= 3,
      'The empty comment icon must remain visible')
    empty.click()
    check(preview.querySelector('details[open]')?.textContent?.includes('No comments yet.'), 'Empty comments must still open')

    click('Home')
    click('Harbor leadership retreat')
    checkExceptionChips(preview, ['Needs Invoice'])
    const count = preview.querySelector('summary.color-lab-context .color-lab-count')!
    check(count.textContent === '2' && getComputedStyle(count).display !== 'none', 'Populated comments must keep the visible count')
  }
  result.textContent = 'PASS: eleven color standards, both themes, four screens, responsive contrast and preview actions'
}

void run().catch(error => { result.textContent = `FAIL: ${error instanceof Error ? error.message : String(error)}` })
