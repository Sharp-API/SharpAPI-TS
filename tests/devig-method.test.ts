// `devig_method` goes out on every call that returns +EV rows. The API does not
// use it elsewhere, so the types refuse it there.

import { afterEach, expect, it, vi } from 'vitest'

import { type DevigMethod, SharpAPI } from '../src/index'

const METHODS: DevigMethod[] = ['power', 'multiplicative', 'additive', 'worst_case', 'best_case']
const api = new SharpAPI('sk_test')
let asked: URL[] = []
const sent = () => asked[asked.length - 1].searchParams.get('devig_method')

function record(name: 'EventSource' | 'WebSocket'): void {
  vi.stubGlobal(name, Object.assign(class {
    constructor(address: string) { asked.push(new URL(address)) }
    addEventListener() {}
    send(text: string) { asked.push(new URL(`message:?${new URLSearchParams(JSON.parse(text).filters)}`)) }
    close() {}
    readyState = 1
  }, { OPEN: 1 }))
}

afterEach(() => {
  asked = []
  vi.unstubAllGlobals()
})

it.each(METHODS)('ev.get() sends %s', async (devig_method) => {
  vi.stubGlobal('fetch', async (address: string) => {
    asked.push(new URL(address))
    return Response.json({ data: [] })
  })
  await api.ev.get({ devig_method })
  expect(sent()).toBe(devig_method)
  await api.ev.get()
  expect(sent()).toBeNull()
})

it('the SSE streams with +EV rows send it', () => {
  record('EventSource')
  for (const open of ['opportunities', 'all'] as const) {
    api.stream[open]({ devig_method: 'worst_case' }).connect()
    expect(sent()).toBe('worst_case')
    api.stream[open]().connect()
    expect(sent()).toBeNull()
  }
  // @ts-expect-error: the odds stream has no +EV rows.
  api.stream.odds({ devig_method: 'worst_case' })
})

it('the WebSocket stream sends it in the address, and updateFilters() in its message', () => {
  record('WebSocket')
  const stream = api.stream.oddsWs({ channels: 'ev', devig_method: 'additive' })
  stream.connect()
  expect(sent()).toBe('additive')
  stream.updateFilters({ devig_method: 'best_case' })
  expect(sent()).toBe('best_case')
  stream.disconnect()
})
