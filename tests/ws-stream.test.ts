// What the WebSocket stream asks for, and what it hands to its handlers.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type NormalizedOdds, type OddsChange, SharpAPI } from '../src/index'
import * as recorded from './fixtures/recorded'

/** Stands in for the runtime's WebSocket and records what the stream does. */
class FakeWebSocket {
  static opened: FakeWebSocket[] = []
  readyState = 0
  sent: unknown[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: ((event: { code: number; reason: string }) => void) | null = null
  constructor(readonly address: string) {
    FakeWebSocket.opened.push(this)
  }
  send(text: string): void {
    this.sent.push(JSON.parse(text))
  }
  close(): void {}
  open(): void {
    this.readyState = 1
    this.onopen?.()
  }
  receive(message: object): void {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
}

const socket = () => FakeWebSocket.opened[FakeWebSocket.opened.length - 1]
const query = () => Object.fromEntries(new URL(socket().address).searchParams)
const api = new SharpAPI('sk_test')

beforeEach(() => {
  FakeWebSocket.opened = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', Object.assign(FakeWebSocket, { OPEN: 1 }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// The server reads channels and filters from the address. They used to go out in
// a `subscribe` message under other names, so the stream carried every game.
describe('filters of oddsWs()', () => {
  it('are in the address, under the names the server reads', () => {
    api.stream
      .oddsWs({
        sport: 'basketball', sportsbook: ['draftkings', 'fanduel'], league: 'nba',
        market: ['moneyline', 'point_spread'], eventId: 'evt_1',
      })
      .connect()
    expect(new URL(socket().address).origin).toBe('wss://ws.sharpapi.io')
    expect(query()).toEqual({
      api_key: 'sk_test', channels: 'odds', sport: 'basketball', sportsbook: 'draftkings,fanduel',
      league: 'nba', market: 'moneyline,point_spread', event_id: 'evt_1',
    })
    socket().open()
    expect(socket().sent).toEqual([])
  })

  it('leave out what was not asked for, and keep a zero', () => {
    api.stream.oddsWs({ channels: ['ev', 'arbitrage'], min_ev: 0, sportsbook: [] }).connect()
    expect(query()).toEqual({ api_key: 'sk_test', channels: 'ev,arbitrage', min_ev: '0' })
  })

  it('still hold after a reconnect', () => {
    const stream = api.stream.oddsWs({ league: 'nba' })
    stream.connect()
    socket().open()
    socket().onclose?.({ code: 1012, reason: '' })
    vi.advanceTimersByTime(1_000)
    expect(FakeWebSocket.opened).toHaveLength(2)
    expect(query().league).toBe('nba')
    stream.disconnect()
  })

  it('updateFilters() replaces them now and for the next connection', () => {
    const stream = api.stream.oddsWs({ league: 'nba', sportsbook: 'draftkings' })
    stream.connect()
    socket().open()
    stream.updateFilters({ leagues: ['nfl'] })
    expect(socket().sent).toEqual([{ type: 'filter', filters: { leagues: ['nfl'] } }])
    socket().onclose?.({ code: 1012, reason: '' })
    vi.advanceTimersByTime(1_000)
    expect(query()).toEqual({ api_key: 'sk_test', channels: 'odds', league: 'nfl' })
    stream.disconnect()
  })
})

describe('messages of oddsWs()', () => {
  it('odds: a changed row carries only what can change, and merges by id', () => {
    const odds = new Map<string, NormalizedOdds>()
    const stream = api.stream
      .oddsWs()
      .on('initial', ({ data }) => {
        for (const row of data) odds.set(row.id, row)
      })
      .on('odds:update', ({ data }) => {
        for (const change of data) {
          odds.set(change.id, { ...odds.get(change.id), ...change } as NormalizedOdds)
        }
      })
      .on('odds:removed', ({ ids }) => {
        for (const id of ids) odds.delete(id)
      })
    stream.connect()
    socket().open()
    const [row, other] = recorded.odds
    socket().receive({ type: 'initial', book: row.sportsbook, data: [row, other] })
    // `max_bet: null`: no size is on offer any more. One price is sent, and the
    // client adds the other two, so the merged row does not keep the old ones.
    const change: OddsChange = {
      id: row.id, event_id: row.event_id, odds_american: 101, is_active: false, max_bet: null,
    }
    // @ts-expect-error — a price is never null.
    const wrong: OddsChange = { id: row.id, odds_american: null }
    expect(wrong.id).toBe(change.id)
    socket().receive({ type: 'odds:update', source: row.sportsbook, count: 1, data: [change] })
    expect(odds.get(row.id)).toEqual({ ...row, ...change, odds_decimal: 2.01, odds_probability: 0.4975 })
    socket().receive({ type: 'odds:removed', source: row.sportsbook, ids: [row.id] })
    expect([...odds.keys()]).toEqual([other.id])
    stream.disconnect()
  })

  it('opportunities reach the handler of the event name the server sends', () => {
    const edges: Array<number | null> = []
    const gone: string[] = []
    const stream = api.stream
      .oddsWs({ channels: 'ev' })
      .on('opportunities_snapshot', ({ data }) => edges.push(...(data.ev ?? []).map((row) => row.ev_percentage)))
      .on('ev:detected', ({ data }) => edges.push(...data.map((row) => row.ev_percentage)))
      .on('ev:expired', ({ expired }) => gone.push(...expired))
    stream.connect()
    const [first, second] = recorded.ev
    socket().receive({ type: 'opportunities_snapshot', data: { ev: [first] } })
    socket().receive({ type: 'ev:detected', data: [second] })
    socket().receive({ type: 'ev:expired', expired: [first.id] })
    expect(edges).toEqual([first.ev_percentage, second.ev_percentage])
    expect(gone).toEqual([first.id])
    stream.disconnect()
  })

  it('refuses event names the server does not send', () => {
    const stream = api.stream.oddsWs()
    // @ts-expect-error — the server sends `odds:update`.
    stream.on('odds_update', () => {})
    // @ts-expect-error — the server sends `snapshot:complete`.
    stream.on('snapshot_complete', () => {})
  })
})
