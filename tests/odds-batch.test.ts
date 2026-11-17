// POST /odds/batch: request body and response shape.
//
// The API answers batch grouped by event, `{ data: { events: [...],
// missing_events: [...] }, updated_at }`. The SDK used to type the answer as a
// flat odds array, so `res.data.map(...)` type-checked and then threw at
// runtime. The fixture is a real answer captured from the deployed API.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { type OddsBatchResponse, SharpAPI } from '../src/index'

const HERE = dirname(fileURLToPath(import.meta.url))
const FIXTURE = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'odds-batch.json'), 'utf8'),
) as OddsBatchResponse
const SOURCE = readFileSync(join(HERE, '..', 'src', 'index.ts'), 'utf8')

type Seen = { url: string; method: string; body: unknown }

/** Stub fetch, record each request, and answer with the batch fixture. */
function stubBatch(): Seen[] {
  const seen: Seen[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push({
        url: String(input),
        method: String(init?.method),
        body: JSON.parse(String(init?.body)),
      })
      return new Response(JSON.stringify(FIXTURE), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }),
  )
  return seen
}

afterEach(() => vi.unstubAllGlobals())

/** Field names declared on an interface body, comments stripped. */
function declaredFields(name: string): string[] {
  const m = new RegExp(`export interface ${name}\\b[^{]*\\{([\\s\\S]*?)\\n\\}`).exec(SOURCE)
  if (!m) throw new Error(`interface ${name} not found`)
  const body = m[1].replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '')
  return body
    .split('\n')
    .map((line) => /^\s*([A-Za-z_]\w*)\??\s*:/.exec(line)?.[1])
    .filter((f): f is string => Boolean(f))
    .sort()
}

describe('odds.batch request', () => {
  it('POSTs event_ids alone when no filters are given', async () => {
    const seen = stubBatch()
    await new SharpAPI('sk_test').odds.batch(['evt_a', 'evt_b'])
    expect(seen).toHaveLength(1)
    expect(new URL(seen[0].url).pathname).toBe('/api/v1/odds/batch')
    expect(seen[0].method).toBe('POST')
    expect(seen[0].body).toEqual({ event_ids: ['evt_a', 'evt_b'] })
  })

  it('sends the filters as body fields next to event_ids', async () => {
    const seen = stubBatch()
    await new SharpAPI('sk_test').odds.batch(['evt_a'], {
      sportsbook: 'draftkings',
      market: 'moneyline',
      market_segment: 'full_game,1st_half',
      competition_ids: ['comp_1'],
      include_futures: true,
    })
    expect(seen[0].body).toEqual({
      event_ids: ['evt_a'],
      sportsbook: 'draftkings',
      market: 'moneyline',
      market_segment: 'full_game,1st_half',
      competition_ids: ['comp_1'],
      include_futures: true,
    })
  })
})

describe('odds.batch response', () => {
  it('returns the grouped answer: events with odds rows, and missing_events', async () => {
    stubBatch()
    const res = await new SharpAPI('sk_test').odds.batch(['nba_knicks_raptors_2026-11-17_b3'])
    expect(res).toEqual(FIXTURE)
    const [event] = res.data.events
    expect(event.event_id).toBe('nba_knicks_raptors_2026-11-17_b3')
    expect(event.odds.map((o) => o.market_label)).toEqual(['Moneyline', 'Moneyline'])
    expect(res.data.missing_events).toEqual(['nonexistent_event_xyz'])
    expect(typeof res.updated_at).toBe('string')
  })

  // Declared fields vs the captured wire. competition_ref is the one optional
  // field this answer leaves out: the API omits it when it cannot name a
  // single competition for the event.
  it('declares exactly the envelope keys the API sends', () => {
    expect(declaredFields('OddsBatchResult')).toEqual(Object.keys(FIXTURE.data).sort())
    const { odds: _odds, ...header } = FIXTURE.data.events[0]
    expect(declaredFields('OddsBatchEvent')).toEqual(
      [...Object.keys(header), 'odds', 'competition_ref'].sort(),
    )
    expect(Object.keys(FIXTURE.data.events[0].odds[0])).toContain('market_label')
    expect(declaredFields('OddsBatchRow')).toEqual(['market_label'])
  })
})
