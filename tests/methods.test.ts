// What the methods send, and what they hand back, on recorded answers.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { SharpAPI } from '../src/index'
import * as recorded from './fixtures/recorded'

/** Answers every request with `body` and records the addresses asked for. */
function answer(body: unknown): URL[] {
  const asked: URL[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      asked.push(new URL(String(input)))
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }),
  )
  return asked
}

afterEach(() => vi.unstubAllGlobals())
const api = new SharpAPI('sk_test')
const updated_at = '2026-12-23T14:29:22Z'

describe('odds', () => {
  it('odds.get() rows read under the names the types declare', async () => {
    answer({ data: recorded.odds, updated_at })
    const [row] = (await api.odds.get({ league: 'nba' })).data
    // Typed reads: each line stops compiling if the field leaves NormalizedOdds.
    const price: number = row.odds_american
    const teams: string = `${row.away_team} @ ${row.home_team}`
    expect(price).toBe(recorded.odds[0].odds_american)
    expect(teams).not.toContain('undefined')
  })

  it('`main` is sent as `is_main_line`, the name the API reads', async () => {
    const asked = answer({ data: [] })
    await api.odds.get({ main: true })
    await api.odds.best({ league: 'nba', main: false })
    expect(asked.map((url) => url.search)).toEqual(['?is_main_line=true', '?league=nba&is_main_line=false'])
  })

  it('pages with the cursor of the page before', async () => {
    const asked = answer({ data: recorded.odds, pagination: recorded.pages[0], updated_at })
    const first = await api.odds.get({ limit: 200 })
    expect(first.pagination?.has_more).toBe(true)
    await api.odds.get({ limit: 200, cursor: first.pagination?.next_cursor ?? undefined })
    expect(asked[1].searchParams.get('cursor')).toBe(recorded.pages[0].next_cursor)
  })

  it('odds.comparison() asks for one event and returns a row per outcome', async () => {
    const asked = answer({ data: recorded.comparison, updated_at })
    const { data } = await api.odds.comparison({ event: 'evt_1', market: ['moneyline', 'run_line'] })
    expect(asked[0].pathname).toBe('/api/v1/odds/comparison')
    expect(Object.fromEntries(asked[0].searchParams)).toEqual({ event_id: 'evt_1', market: 'moneyline,run_line' })
    const best: number = data[0].books[0].odds_american
    expect(best).toBe(recorded.comparison[0].books[0].odds_american)
  })

  it('odds.best() needs a sport, league or event, as the API does', async () => {
    answer({ data: recorded.best, updated_at })
    await api.odds.best({ sport: 'basketball' })
    await api.odds.best({ league: ['nba', 'wnba'], market: 'moneyline' })
    await api.odds.best({ event: 'evt_1' })
    // @ts-expect-error — none of the three.
    await api.odds.best({ market: 'moneyline' })
    // @ts-expect-error — no filter at all.
    await api.odds.best()
  })

  it('odds.closing() holds one object per sportsbook, with the prices in `odds`', async () => {
    answer({ data: recorded.closing })
    const { data } = await api.odds.closing('evt_1')
    const [book, close] = Object.entries(data.books)[0]
    const price: number = close.odds[0].odds_american
    expect(close.captured_at).toBe(recorded.closing.books[book].captured_at)
    expect(price).toBe(recorded.closing.books[book].odds[0].odds_american)
  })
})
