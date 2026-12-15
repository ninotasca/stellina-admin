import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { access, mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'

const frontend = fileURLToPath(new URL('..', import.meta.url))

// A pipe avoids a listening debugging port; explicit device metrics avoid
// Chrome's minimum desktop window width masking narrow-layout regressions.
function browser(chrome, directory) {
  const child = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-pipe', `--user-data-dir=${join(directory, 'profile')}`], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] })
  let id = 0, buffer = '', stderr = ''
  const pending = new Map()
  child.stderr.on('data', data => { stderr += data })
  child.stdio[4].on('data', data => {
    buffer += data.toString()
    let end
    while ((end = buffer.indexOf('\0')) >= 0) {
      const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1)
      if (pending.has(message.id)) {
        const { resolve, reject, timer } = pending.get(message.id)
        pending.delete(message.id); clearTimeout(timer)
        if (message.error) reject(new Error(JSON.stringify(message.error)))
        else resolve(message.result)
      }
    }
  })
  child.on('exit', (code, signal) => {
    for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(new Error(`Chrome exited ${code}/${signal}: ${stderr}`)) }
    pending.clear()
  })
  const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const key = ++id
    const timer = setTimeout(() => { pending.delete(key); reject(new Error(`Chrome timed out: ${method}: ${stderr}`)) }, 20000)
    pending.set(key, { resolve, reject, timer })
    child.stdio[3].write(JSON.stringify({ id: key, method, params, sessionId }) + '\0')
  })
  return { call, close: () => new Promise(resolve => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve()
    child.once('exit', resolve)
    child.kill()
  }) }
}

test('styled Edit Category: narrow/wide correction, keyboard, contrast and persistence flows', { timeout: 90000 }, async t => {
  const candidates = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'].filter(Boolean)
  let chrome
  for (const candidate of candidates) try { await access(candidate); chrome = candidate; break } catch { /* next */ }
  assert.ok(chrome, 'Installed Chrome/Chromium required')
  const output = await build({ root: frontend, configFile: false, logLevel: 'silent', define: { 'process.env.NODE_ENV': '"development"', '__STELLINA_PUBLIC_CONFIG__': JSON.stringify(globalThis.__STELLINA_PUBLIC_CONFIG__) }, esbuild: { jsx: 'automatic' }, build: { write: false, minify: false, lib: { entry: join(frontend, 'test/invoice-correction.browser.tsx'), formats: ['iife'], name: 'InvoiceCorrection' } } })
  const assets = (Array.isArray(output) ? output : [output]).flatMap(item => item.output)
  const bundle = assets.find(item => item.type === 'chunk')
  const css = assets.filter(item => item.type === 'asset' && item.fileName.endsWith('.css')).map(item => item.source).join('\n').replace(/@import url\([^;]+;/g, '')
  const directory = process.env.NIN522_VISUAL_DIR || await mkdtemp(join(tmpdir(), 'stellina-invoice-correction-'))
  await mkdir(directory, { recursive: true })
  const chromeProcess = browser(chrome, directory)
  try {
    const page = join(directory, 'index.html')
    await writeFile(page, `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body><div id="root"></div><pre id="result">pending</pre><script>${bundle.code.replaceAll('</script', '<\\/script')}</script></body></html>`)
    const { targetId } = await chromeProcess.call('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await chromeProcess.call('Target.attachToTarget', { targetId, flatten: true })
    const call = (method, params) => chromeProcess.call(method, params, sessionId)
    const evaluate = async expression => (await call('Runtime.evaluate', { expression, returnByValue: true })).result.value
    for (const width of [390, 1440]) for (const state of ['', 'conflict', 'undo', 'saving', 'failure', 'conflict-dark', 'undo-dark']) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false })
      const url = pathToFileURL(page).href + `?case=${width}-${state}` + (state ? `#${state}` : '')
      await call('Page.navigate', { url })
      let result
      for (let attempt = 0; attempt < 200; attempt++) {
        result = await evaluate(`location.href === ${JSON.stringify(url)} ? document.getElementById('result')?.textContent : null`)
        if (result && result !== 'pending') break
        await new Promise(resolve => setTimeout(resolve, 25))
      }
      assert.equal(result, state ? 'PASS: styled visual fixture' : 'PASS: matrix transitions; clear; undo; conflicts; retry; cancel; legacy; hotel; dmc', `${width}/${state}: ${result}`)
      assert.equal(await evaluate('innerWidth'), width)
      if (state !== 'saving') {
        await evaluate('document.querySelector("dialog input[type=date]").focus()')
        await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
        await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
        assert.equal(await evaluate('document.activeElement.closest("dialog") !== null && document.activeElement.matches(":focus-visible") && parseFloat(getComputedStyle(document.activeElement).outlineWidth) >= 2'), true, 'keyboard focus must stay visible inside dialog')
      } else {
        assert.equal(await evaluate('Array.from(document.querySelectorAll("dialog button,section[aria-label=Invoices] input,section[aria-label=Invoices] select")).every(node => node.disabled)'), true, 'saving controls must be disabled')
      }
      t.diagnostic(`${width}/${state || 'workflow'} contrast: ${await evaluate('document.getElementById("result").dataset.contrast')}`)
      if (state.startsWith('conflict')) {
        const key = async () => {
          await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
          await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
          await call('Runtime.evaluate', { expression: 'new Promise(resolve => requestAnimationFrame(resolve))', awaitPromise: true })
        }
        await evaluate(`document.querySelector('[aria-label="Clear Payment Received Date"]').focus()`)
        await key()
        assert.equal(await evaluate(`document.querySelector('[aria-label="Undo clear Payment Received Date"]') !== null`), true, 'keyboard Clear failed')
        await evaluate(`document.querySelector('[aria-label="Undo clear Payment Received Date"]').focus()`)
        await key()
        assert.equal(await evaluate(`document.querySelector('[aria-label="Clear Payment Received Date"]') !== null`), true, 'keyboard Undo failed')
      }
      if (state) {
        // Scroll the edited dates and primary action into view for visual review.
        await evaluate('document.querySelector("dialog").scrollTop = document.querySelector("dialog").scrollHeight')
        const { data } = await call('Page.captureScreenshot', { format: 'png' })
        await writeFile(join(directory, `${width}-${state}.png`), Buffer.from(data, 'base64'))
      }
    }
  } finally {
    await chromeProcess.close()
    if (!process.env.NIN522_VISUAL_DIR) await rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
  }
})
