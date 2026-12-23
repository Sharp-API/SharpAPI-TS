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

// The API has no address for a single sport, league or sportsbook: these three
// calls answered 404 for every id.
describe('get(id) on the reference lists', () => {
  it.each([
    ['sports', recorded.sports, (id: string) => api.sports.get(id)],
    ['leagues', recorded.leagues, (id: string) => api.leagues.get(id)],
    ['sportsbooks', [{ id: 'draftkings' }, { id: 'pinnacle' }], (id: string) => api.sportsbooks.get(id)],
  ])('%s.get() picks the row out of the list', async (name, rows, get) => {
    const wanted = rows[rows.length - 1]
    const asked = answer({ data: rows, updated_at })
    expect(await get(wanted.id)).toEqual({ data: wanted, updated_at })
    expect((await get(wanted.id.toUpperCase())).data).toEqual(wanted)
    expect(asked.map((url) => url.pathname)).toEqual([`/api/v1/${name}`, `/api/v1/${name}`])
  })

  it('rejects an unknown id the way the API rejects one', async () => {
    answer({ data: recorded.leagues, updated_at })
    await expect(api.leagues.get('no_such_league')).rejects.toMatchObject({
      message: 'Unknown league: no_such_league',
      code: 'not_found',
      status: 404,
    })
  })
})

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

it('opportunity rows read under the names the types declare', async () => {
  answer({ data: recorded.ev, updated_at })
  const [bet] = (await api.ev.get({ min_ev: 3 })).data
  // `null` while the sharp price is suspended, so the type asks for a check.
  const edge: number = bet.ev_percentage ?? 0
  expect(edge).toBe(recorded.ev[0].ev_percentage)
  answer({ data: recorded.arbitrage, updated_at })
  const [arb] = (await api.arbitrage.get({ min_profit: 1 })).data
  const stakes: number[] = arb.legs.map((leg) => leg.stake_percent)
  expect([arb.profit_percent, ...stakes].every(Number.isFinite)).toBe(true)
})

it('arbitrage has no csv(): the API has no CSV answer', () => {
  expect('csv' in api.arbitrage).toBe(false)
})
