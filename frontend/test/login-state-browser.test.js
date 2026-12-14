import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { build } from 'vite'

const frontend = fileURLToPath(new URL('..', import.meta.url))
async function renderBrowser(entry, expected, responsive = false) {
  const candidates = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'].filter(Boolean)
  let chrome
  for (const candidate of candidates) try { await access(candidate); chrome = candidate; break } catch { /* next */ }
  assert.ok(chrome, 'Installed Chrome/Chromium required')
  const config = { environment: 'development', clientLogLevel: 'debug', apiBaseUrl: '/api/v1', buildVersion: 'fixture', registryRevision: 'test', siteId: 'fixture', manifest: { schemaVersion: 1, applicationId: 'stellina-admin', api: { owner: 'unoventi-api', productNamespace: 'stellina', coreCapabilities: ['auth'] }, auth: { siteKey: 'stellina' }, branding: { displayName: 'Stellina Admin', logoPath: '/brand/stellina-logo-black.png', postLoginPath: '/dashboard' } }, supabaseUrl: 'https://fixture.invalid', supabasePublishableKey: 'sb_publishable_fixture_0000000000', switches: { showBuildInfo: false, enableMagicLoginUi: false, includeTestBookings: false } }
  const output = await build({ root: frontend, configFile: false, logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"', __STELLINA_PUBLIC_CONFIG__: JSON.stringify(config) }, esbuild: { jsx: 'automatic' }, plugins: [{ name: 'login-state-fixture', enforce: 'pre', load(id) {
    if (id.endsWith('/platform/auth/supabase.ts')) return `export const supabase={auth:{signOut:async()=>({error:null}),signInWithOAuth:async()=>({error:null})}};`
    if (id.endsWith('/platform/auth/api.ts')) return `export const reportAuthEvent=async()=>{};`
  } }], build: { write: false, minify: false, lib: { entry: join(frontend, entry), formats: ['iife'], name: 'LoginState' } } })
  const assets = (Array.isArray(output) ? output : [output]).flatMap(item => item.output)
  const bundle = assets.find(item => item.type === 'chunk')
  const styles = assets.filter(item => item.type === 'asset' && item.fileName.endsWith('.css')).map(item => String(item.source))
    .join('\n').replace(/@import[^;]+;/g, '')
  const directory = await mkdtemp(join(tmpdir(), 'stellina-login-state-'))
  try {
    const page = join(directory, 'index.html')
    const document = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${styles}</style></head><body><div id="root"></div><pre id="result">pending</pre><script>${bundle.code.replaceAll('</script', '<\\/script')}</script></body></html>`
    const frameDocument = document.replace('<body><div id="root"></div><pre id="result">pending</pre>', `<body><div id="root"></div><pre id="result">pending</pre><script>
      const result = window.document.getElementById('result');
      new MutationObserver(() => parent.postMessage(result.textContent, '*')).observe(result, {childList: true});
      window.addEventListener('error', event => { result.textContent = 'FAIL: ' + event.message });
      window.addEventListener('unhandledrejection', event => { result.textContent = 'FAIL: ' + event.reason });
    </script>`)
    const frameHost = `<!doctype html><meta charset="utf-8"><pre id="result">pending</pre><iframe title="Responsive browser fixture" width="1440" height="850" style="border:0"></iframe><script>
      const frame = window.document.querySelector('iframe');
      window.addEventListener('message', event => {
        if (event.source === frame.contentWindow) window.document.getElementById('result').textContent = event.data;
      });
      frame.srcdoc = ${JSON.stringify(frameDocument).replaceAll('<', '\\u003c')};
    </script>`
    await writeFile(page, responsive ? frameHost : document)
    const { stdout, stderr } = await promisify(execFile)(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${join(directory, 'profile')}`, `--virtual-time-budget=${responsive ? 12000 : 8000}`, '--dump-dom', pathToFileURL(page).href], { timeout: 70000, maxBuffer: 16 * 1024 * 1024 })
    const result = stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1]
    assert.equal(result, expected, result ?? stderr.slice(-2000))
  } finally { await rm(directory, { recursive: true, force: true }) }
}

test('points comments share canonical records across booking and tracker', { timeout: 90000 }, () =>
  renderBrowser('test/points-comments.browser.tsx', 'PASS: canonical records; isolation; saved counts; multiline; safe text; retry; unsaved rows; reload; business facts'))

test('Stellina login exposes unavailable semantics and retry in a real browser', { timeout: 90000 }, () =>
  renderBrowser('test/login-state.browser.tsx', 'PASS: unavailable announcement; controls hidden; retry'))

test('TailAdmin routes preserve desktop and mobile booking and CRM workflows', { timeout: 90000 }, () =>
  renderBrowser('test/tailadmin-migration.browser.tsx', 'PASS: TailAdmin shell, filters, tables, CRM pagination, booking design labs', true))

test('Stellina color standards preview supports every concept in both themes', { timeout: 90000 }, () =>
  renderBrowser('test/color-standards-lab.browser.tsx', 'PASS: eleven color standards, both themes, four screens, responsive contrast and preview actions', true))

test('shared header booking action preserves responsive labels, focus and navigation', { timeout: 90000 }, () =>
  renderBrowser('test/create-booking-action.browser.tsx', 'PASS: booking labels, height, themes, layout, focus, routes and navigation', true))

test('IAM-IDN-003: Google sign-in clears a prior local provider session before OAuth', async () => {
  const source = await import('node:fs/promises').then(({ readFile }) => readFile(join(frontend, 'src/features/authentication/Login.tsx'), 'utf8'))
  const clearIndex = source.indexOf("signOut({ scope: 'local' })")
  const oauthIndex = source.indexOf('signInWithOAuth({')
  assert.ok(clearIndex >= 0, 'Google sign-in must clear the local provider session')
  assert.ok(oauthIndex > clearIndex, 'Local provider-session clearing must precede OAuth')
})

