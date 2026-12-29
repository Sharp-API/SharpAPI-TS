// A row of the API carries one price: the one `odds_format` names, American by
// default from February 1, 2027. The client works out the other two, so every
// row has the prices its type names.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { type OddsFormat, SharpAPI } from '../src/index'
import * as recorded from './fixtures/recorded'

const FORMATS: OddsFormat[] = ['american', 'decimal', 'probability']
const KEYS = FORMATS.map((format) => `odds_${format}`)
const api = new SharpAPI('sk_test')
type Row = Record<string, unknown>

/** An answer as the API sends it with `odds_format=keep`. */
function narrowed(value: unknown, keep: OddsFormat): unknown {
  if (Array.isArray(value)) return value.map((item) => narrowed(item, keep))
  if (value === null || typeof value !== 'object') return value
  const row = value as Row
  if ('american' in row) {
    // A price of odds.best(); the ones in `all_books` have no probability.
    return { [`odds_${keep}`]: row[keep] ?? 1 / (row.decimal as number) }
  }
  const gone = 'odds_american' in row ? KEYS.filter((key) => key !== `odds_${keep}`) : []
  return Object.fromEntries(
    Object.entries(row).filter(([key]) => !gone.includes(key)).map(([key, item]) => [key, narrowed(item, keep)]),
  )
}

/** [american, decimal, probability] of every price in an answer, in order. */
function prices(value: unknown): number[][] {
  if (value === null || typeof value !== 'object') return []
  const row = value as Row
  const nested = Object.values(row).flatMap(prices)
  const names = 'american' in row ? FORMATS : 'odds_american' in row ? KEYS : undefined
  if (!names) return nested
  const [american, decimal, probability] = names.map((name) => row[name] as number)
  return [[american, decimal, probability ?? 1 / decimal], ...nested]
}

let asked: { address: URL; body: Row }[] = []
function answerWith(data: unknown): void {
  asked = []
  vi.stubGlobal('fetch', async (address: string, init?: RequestInit) => {
    asked.push({ address: new URL(address), body: JSON.parse(String(init?.body ?? '{}')) })
    return Response.json({ data })
  })
}
afterEach(() => vi.unstubAllGlobals())

const CALLS: [name: string, data: unknown, call: (f?: OddsFormat) => Promise<{ data: unknown }>][] = [
  ['odds.get()', recorded.odds, (odds_format) => api.odds.get({ odds_format })],
  ['odds.best()', recorded.best, (odds_format) => api.odds.best({ league: 'nba', odds_format })],
  ['odds.batch()', { events: recorded.batchEvents }, (odds_format) => api.odds.batch(['e1'], { odds_format })],
  ['ev.get()', recorded.ev, (odds_format) => api.ev.get({ odds_format })],
  ['arbitrage.get()', recorded.arbitrage, (odds_format) => api.arbitrage.get({ odds_format })],
  ['middles.get()', recorded.middles, (odds_format) => api.middles.get({ odds_format })],
]

describe.each(CALLS)('%s', (_name, data, call) => {
  it.each(FORMATS)('has all three prices when the API sends %s only', async (keep) => {
    answerWith(data)
    const full = prices((await call()).data)
    answerWith(narrowed(data, keep))
    const got = prices((await call(keep)).data)
    expect(full.length).toBeGreaterThan(0)
    expect(got).toHaveLength(full.length)
    const column = FORMATS.indexOf(keep)
    got.forEach((one, i) => {
      expect(one[column]).toBeCloseTo(full[i][column], 9) // as sent
      // American is a whole number and probability has 4 places, so the others
      // can be a little off: 0.0011 is a price of +90809, not +94905.
      const off = Math.max(...one.map((price, j) => Math.abs(price / full[i][j] - 1)))
      expect(off).toBeLessThan(keep === 'probability' ? 0.05 : 0.02)
    })
  })

  it('is as before when the API sends all three', async () => {
    answerWith(data)
    expect((await call()).data).toEqual(data)
  })

  it('sends odds_format', async () => {
    answerWith(data)
    await call('decimal')
    const { address, body } = asked[0]
    expect(address.searchParams.get('odds_format') ?? body.odds_format).toBe('decimal')
    await call()
    expect(asked[1].address.searchParams.has('odds_format')).toBe(false)
    expect(asked[1].body).not.toHaveProperty('odds_format')
  })
})

it('rounds as the API does, and a price of 0 stays no price', async () => {
  const cases: [Row, number[]][] = [
    [{ odds_american: -110 }, [-110, 1.909, 0.5238]],
    [{ odds_american: 150 }, [150, 2.5, 0.4]],
    [{ odds_decimal: 1.909 }, [-110, 1.909, 0.5238]],
    // Ties go up: 1.3125, 1.0125 and 0.15625.
    [{ odds_american: -320 }, [-320, 1.313, 0.7619]],
    [{ odds_american: -8000 }, [-8000, 1.013, 0.9877]],
    [{ odds_american: 540 }, [540, 6.4, 0.1563]],
    [{ odds_decimal: 2 }, [100, 2, 0.5]],
    [{ odds_probability: 0.25 }, [300, 4, 0.25]],
    [{ odds_probability: 0.8 }, [-400, 1.25, 0.8]],
    [{ odds_american: 0 }, [0, 0, 0]],
    [{ odds_decimal: 1 }, [0, 1, 0]],
    [{ odds_probability: 1 }, [0, 0, 1]],
  ]
  answerWith(cases.map(([sent]) => sent))
  const rows = (await api.odds.get()).data as unknown as Row[]
  expect(rows.map((row) => KEYS.map((key) => row[key]))).toEqual(cases.map(([, want]) => want))
})

it('leaves a row with two prices, or none, as it was sent', async () => {
  answerWith(recorded.comparison) // American and decimal, no probability
  expect((await api.odds.comparison({ event: 'e1' })).data).toEqual(recorded.comparison)
  answerWith(recorded.events)
  expect((await api.events.list()).data).toEqual(recorded.events)
})

describe('streams', () => {
  const filled = { id: '1', odds_american: -110, odds_decimal: 1.909, odds_probability: 0.5238 }

  it('SSE rows have all three prices, and odds_format is in the address', () => {
    let address = ''
    const listeners = new Map<string, (event: { data: string }) => void>()
    vi.stubGlobal('EventSource', class {
      constructor(url: string) { address = url }
      addEventListener(name: string, listener: (event: { data: string }) => void) { listeners.set(name, listener) }
      close() {}
    })
    const got: unknown[] = []
    api.stream.odds({ odds_format: 'american' }).on('odds:update', ({ data }) => got.push(data.odds)).connect()
    listeners.get('odds:update')?.({ data: JSON.stringify({ odds: [{ id: '1', odds_american: -110 }] }) })
    expect(new URL(address).searchParams.get('odds_format')).toBe('american')
    expect(got).toEqual([[filled]])
  })

  it('WebSocket rows have all three prices, and odds_format is in the address', () => {
    let address = ''
    const socket: { onmessage?: (event: { data: string }) => void } = {}
    vi.stubGlobal('WebSocket', Object.assign(function open(url: string) {
      address = url
      return socket
    }, { OPEN: 1 }))
    const got: unknown[] = []
    api.stream.oddsWs({ odds_format: 'probability' }).on('odds:update', ({ data }) => got.push(data)).connect()
    socket.onmessage?.({ data: JSON.stringify({ type: 'odds:update', data: [{ id: '1', odds_american: -110 }] }) })
    expect(new URL(address).searchParams.get('odds_format')).toBe('probability')
    expect(got).toEqual([[filled]])
  })
})
