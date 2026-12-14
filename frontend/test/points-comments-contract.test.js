import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPointsCommentsApi } from '../src/features/commissions/points-comments.generated.ts'
import { commissionApi } from '../src/features/commissions/api.ts'
import { stellinaProtectedApiClient } from '../src/platform/http/index.ts'
import { generate } from '../scripts/generate-points-comments.mjs'

const api = process.env.UNOVENTI_API_REPOSITORY ?? process.env.UNOVENTI_API_ROOT
  ?? fileURLToPath(new URL('../../../unoventi-api/', import.meta.url))
const source = readFileSync(resolve(api, 'docs/contracts/stellina-points-comments.v1.json'), 'utf8')
const schema = JSON.parse(source)
const generated = readFileSync(new URL('../src/features/commissions/points-comments.generated.ts', import.meta.url), 'utf8')
test('points-comment client exactly tracks the canonical versioned API contract', () => {
  assert.equal(generated, generate(source))
  for (const mutate of [
    s => { s.components.schemas.PointsCommentCreate.required.push('extra') },
    s => { s.components.schemas.PointsComment.properties.body.type = 'integer' },
    s => { s.paths['/api/v1/stellina/commissions/points/{point_id}/comments'].get.parameters.find(p => p.name === 'limit').schema.maximum = 50 },
    s => { delete s.paths['/api/v1/stellina/commissions/points/{point_id}/comments'].post.responses['409'] },
  ]) {
    const changed = structuredClone(schema)
    mutate(changed)
    assert.notEqual(generate(JSON.stringify(changed)), generated)
  }
})

function example(s) {
  if (s.const !== undefined) return s.const
  if (s.enum) return s.enum[0]
  if (s.$ref) return example(schema.components.schemas[s.$ref.split('/').at(-1)])
  if (s.anyOf) return example(s.anyOf[0])
  if (s.type === 'object') return s.properties
    ? Object.fromEntries(Object.entries(s.properties).map(([key, value]) => [key, example(value)])) : { 'record-id': 2 }
  if (s.type === 'array') return [example(s.items)]
  if (s.type === 'integer') return 2
  if (s.type === 'string') return s.format === 'uuid' ? '12345678-1234-1234-1234-123456789abc' : s.format === 'date-time' ? '2026-12-13T12:00:00Z' : '  first\nsecond  '
  if (s.type === 'null') return null
  throw new Error('Unsupported canonical schema fixture')
}

test('real consumer adapter preserves canonical payloads, responses, pagination and failures', async () => {
  const old = stellinaProtectedApiClient.defaults.adapter
  const calls = []
  let responseBody
  const failure = new Error('transport failure')
  let fail = false
  stellinaProtectedApiClient.defaults.adapter = async config => {
    calls.push(config)
    if (fail) throw failure
    return { data: responseBody, status: 200, statusText: 'OK', headers: {}, config }
  }
  try {
    const base = '/api/v1/stellina/commissions/points/{point_id}/comments'
    responseBody = example(schema.paths[base].post.responses['200'].content['application/json'].schema)
    assert.deepEqual(await commissionApi.addPointsComment('record-id', '  first\nsecond  ', 'submission-id'), responseBody)
    assert.equal(calls.at(-1).method, 'post')
    assert.equal(calls.at(-1).url, '/commissions/points/record-id/comments')
    assert.deepEqual(JSON.parse(calls.at(-1).data), { body: '  first\nsecond  ', submission_id: 'submission-id' })
    const controller = new AbortController()
    await commissionApi.addPointsComment('record-id', 'text', 'submission-id', controller.signal)
    assert.equal(calls.at(-1).signal, controller.signal)
    const callsBeforeCancellation = calls.length
    controller.abort()
    await assert.rejects(commissionApi.addPointsComment('record-id', 'text', 'submission-id', controller.signal), { code: 'ERR_CANCELED' })
    assert.equal(calls.length, callsBeforeCancellation, 'Cancelled writes must not reach transport')
    responseBody = example(schema.paths[base].get.responses['200'].content['application/json'].schema)
    assert.deepEqual(await commissionApi.listPointsComments('record-id', undefined, 'cursor-id'), responseBody)
    assert.equal(calls.at(-1).params.before, 'cursor-id')
    await createPointsCommentsApi(stellinaProtectedApiClient).listPointsComments({ point_id: 'record-id', limit: 1, before: 'cursor-id' })
    assert.equal(calls.at(-1).params.limit, 1)
    responseBody = { 'record-id': 2 }
    assert.deepEqual(await commissionApi.pointsCommentCounts(['record-id']), responseBody)
    assert.deepEqual(JSON.parse(calls.at(-1).data), { point_record_ids: ['record-id'] })
    fail = true
    for (const run of [() => commissionApi.pointsCommentCounts(['record-id']), () => commissionApi.listPointsComments('record-id'), () => commissionApi.addPointsComment('record-id', 'text', 'submission-id')]) {
      await assert.rejects(run, error => error === failure)
    }
  } finally { stellinaProtectedApiClient.defaults.adapter = old }
})

test('canonical HTTP failures pass through the real protected client as safe rejections', async () => {
  const { AxiosError } = await import('axios')
  const previous = stellinaProtectedApiClient.defaults.adapter
  try {
    for (const [path, methods] of Object.entries(schema.paths)) for (const [method, operation] of Object.entries(methods)) {
      for (const [status, response] of Object.entries(operation.responses)) {
        if (Number(status) < 400) continue
        const data = response.content['application/json'].example ?? example(response.content['application/json'].schema)
        stellinaProtectedApiClient.defaults.adapter = async config => {
          throw new AxiosError('Rejected', 'ERR_BAD_REQUEST', config, undefined,
            { data, status: Number(status), statusText: 'Rejected', config, headers: {} })
        }
        const call = operation.operationId === 'pointsCommentCounts'
          ? () => commissionApi.pointsCommentCounts(['record-id'])
          : method === 'get' ? () => commissionApi.listPointsComments('record-id')
            : () => commissionApi.addPointsComment('record-id', 'text', 'submission-id')
        await assert.rejects(call, error => {
          assert.equal(error.response.status, Number(status), `${method} ${path}`)
          assert.deepEqual(error.response.data, data)
          assert.equal(error.errorCode, data.code)
          assert.equal(error.correlationId, data.correlation_id)
          assert.deepEqual(error.validationErrors, data.field_errors)
          assert.equal(error.message, `${data.detail} Reference: ${data.correlation_id}`)
          return true
        })
      }
    }
  } finally { stellinaProtectedApiClient.defaults.adapter = previous }
})


test('consumer sanitizes provider content even when a points-comment code is recognized', async () => {
  const { AxiosError } = await import('axios')
  const previous = stellinaProtectedApiClient.defaults.adapter
  try {
    const base = '/api/v1/stellina/commissions/points/{point_id}/comments'
    const expected = schema.paths[base].post.responses['422'].content['application/json'].example
    stellinaProtectedApiClient.defaults.adapter = async config => {
      throw new AxiosError('private-exception-canary', 'ERR_BAD_REQUEST', config, undefined, {
        data: { ...expected, detail: 'private-provider-canary', field_errors: Array.from({ length: 30 }, () => ({ field: 'private-field-canary', code: 'private-code-canary', message: 'private-message-canary', input: 'private-input-canary' })) },
        status: 422, statusText: 'Rejected', config, headers: {},
      })
    }
    await assert.rejects(commissionApi.addPointsComment('record-id', 'text', 'submission-id'), error => {
      assert.equal(error.response.data.code, expected.code)
      assert.equal(error.response.data.correlation_id, expected.correlation_id)
      assert.equal(error.response.data.field_errors.length, 10)
      assert.deepEqual(error.response.data.field_errors[0], { field: 'request', code: 'invalid_value', message: 'Provide a valid value.' })
      assert.ok(!JSON.stringify(error.response.data).includes('private-'))
      assert.ok(!error.message.includes('private-'))
      return true
    })
  } finally { stellinaProtectedApiClient.defaults.adapter = previous }
})
