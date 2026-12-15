// JSON stdin/stdout bridge used by the disposable PostgreSQL rehearsal.
// Runs the actual frontend serializer and response reader without a server.
import { readFileSync } from 'node:fs'
import { commissionApi } from '../src/features/commissions/api.ts'
import { stellinaProtectedApiClient } from '../src/platform/http/index.ts'
const input = JSON.parse(readFileSync(0, 'utf8'))
let request
stellinaProtectedApiClient.defaults.adapter = async config => {
  request = { method: config.method, path: config.baseURL + config.url,
    ...(config.data ? { body: JSON.parse(config.data) } : {}) }
  return { status: 200, statusText: 'OK', headers: {}, config, data: input.response ?? {} }
}
const result = input.method === 'put'
  ? await commissionApi.updateLineItem(input.id, input.payload)
  : await commissionApi.getEvent(input.id)
process.stdout.write(JSON.stringify({ request, result }))
