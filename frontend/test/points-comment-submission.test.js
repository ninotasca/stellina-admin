import test from 'node:test'
import assert from 'node:assert/strict'
import { pointsSubmission } from '../src/features/commissions/points-comment-submission.ts'

function storage() {
  const values = new Map()
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key), values }
}

test('lost response, remount and reload retain the logical identifier without storing text', async () => {
  const state = storage()
  const first = await pointsSubmission(state, 'actor-a', 'point-a', 'Private\nmultiline text')
  const afterReload = await pointsSubmission(state, 'actor-a', 'point-a', 'Private\nmultiline text')
  assert.equal(first.id, afterReload.id)
  assert.doesNotMatch([...state.values.values()].join(), /Private|multiline/)
  afterReload.complete()
  const intentionalRepeat = await pointsSubmission(state, 'actor-a', 'point-a', 'Private\nmultiline text')
  assert.notEqual(first.id, intentionalRepeat.id)
})

test('record, actor and changed content have independent submissions', async () => {
  const state = storage()
  const operations = await Promise.all([
    pointsSubmission(state, 'actor-a', 'point-a', 'One'),
    pointsSubmission(state, 'actor-a', 'point-b', 'One'),
    pointsSubmission(state, 'actor-b', 'point-a', 'One'),
  ])
  const changed = await pointsSubmission(state, 'actor-a', 'point-a', 'Two')
  assert.equal(new Set([...operations.map(op => op.id), changed.id]).size, 4)
  operations[0].complete()
  assert.equal((await pointsSubmission(state, 'actor-a', 'point-a', 'Two')).id, changed.id)
})

test('unavailable durable storage prevents an unsafe submission', async () => {
  const state = storage()
  state.setItem = () => { throw new Error('Storage blocked') }
  await assert.rejects(pointsSubmission(state, 'actor-a', 'point-a', 'Hello'), /Storage blocked/)
})

test('editing an uncertain submission does not discard its original retry identity', async () => {
  const state = storage()
  const first = await pointsSubmission(state, 'actor-a', 'point-a', 'Original')
  const edited = await pointsSubmission(state, 'actor-a', 'point-a', 'Edited')
  assert.equal((await pointsSubmission(state, 'actor-a', 'point-a', 'Original')).id, first.id)
  edited.complete()
  assert.equal((await pointsSubmission(state, 'actor-a', 'point-a', 'Original')).id, first.id)
  first.complete()
  assert.equal(state.values.size, 0)
})

test('legacy retry state survives a compatible frontend upgrade', async () => {
  const state = storage()
  const first = await pointsSubmission(state, 'actor-a', 'point-a', 'Original')
  const [key, value] = [...state.values.entries()][0]
  const [digest, id] = Object.entries(JSON.parse(value).pending)[0]
  state.setItem(key, JSON.stringify({ digest, id }))
  assert.equal((await pointsSubmission(state, 'actor-a', 'point-a', 'Original')).id, first.id)
})

test('read failures prevent replacing an uncertain retry identifier', async () => {
  const state = storage()
  state.getItem = () => { throw new Error('Read blocked') }
  await assert.rejects(pointsSubmission(state, 'actor-a', 'point-a', 'Hello'), /Read blocked/)
  assert.equal(state.values.size, 0)
})

test('pending identifiers are bounded without evicting uncertain submissions', async () => {
  const state = storage()
  const first = await pointsSubmission(state, 'actor-a', 'point-a', 'Original')
  for (let i = 1; i < 100; i++) await pointsSubmission(state, 'actor-a', 'point-a', `Draft ${i}`)
  await assert.rejects(pointsSubmission(state, 'actor-a', 'point-a', 'Overflow'), /Too many unconfirmed/)
  assert.equal((await pointsSubmission(state, 'actor-a', 'point-a', 'Original')).id, first.id)
  first.complete()
  await pointsSubmission(state, 'actor-a', 'point-a', 'Overflow')
})

test('damaged retry state blocks submission without replacing possible deduplication keys', async () => {
  for (const raw of ['{', 'null', '[]', '{}', '{"pending":null}', '{"pending":[]}',
    '{"pending":{"invalid":"invalid"}}', '{"digest":"invalid","id":"invalid"}']) {
    const state = storage()
    const key = 'stellina:points-submission:actor-a:point-a'
    state.setItem(key, raw)
    await assert.rejects(pointsSubmission(state, 'actor-a', 'point-a', 'Hello'), /prevent duplicates/)
    assert.equal(state.getItem(key), raw)
  }
})

test('cancellation during fingerprinting cannot start a submission in a new composer lifetime', async () => {
  const state = storage()
  const controller = new AbortController()
  const preparing = pointsSubmission(state, 'actor-a', 'point-a', 'Hello', controller.signal)
  controller.abort()
  await assert.rejects(preparing, { name: 'AbortError' })
  assert.equal(state.values.size, 0)
})

test('cancelling an uncertain request keeps its identifier for a later retry', async () => {
  const state = storage()
  const controller = new AbortController()
  const submission = await pointsSubmission(state, 'actor-a', 'point-a', 'Hello', controller.signal)
  controller.abort()
  assert.equal((await pointsSubmission(state, 'actor-a', 'point-a', 'Hello')).id, submission.id)
})
