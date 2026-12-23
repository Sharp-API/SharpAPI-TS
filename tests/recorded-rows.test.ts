// The SDK's types against rows recorded from the live API.
//
// `fixtures/recorded.ts` holds those rows as typed values, so
// `tsc -p tsconfig.test.json` already fails when a type and the API disagree.
// The compiler cannot see one case: an optional field whose name the API never
// sends. It reads `undefined` on every row, without an error. This file covers it.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import * as recorded from './fixtures/recorded'

const HERE = dirname(fileURLToPath(import.meta.url))
const SOURCE = readFileSync(join(HERE, '..', 'src', 'index.ts'), 'utf8')

/** Field names an interface declares itself, without the inherited ones. */
function declaredFields(name: string): string[] {
  const body = new RegExp(`export interface ${name}\\b[^{]*\\{\\n([\\s\\S]*?)\\n\\}`).exec(SOURCE)
  if (!body) throw new Error(`interface ${name} not found`)
  const code = body[1].replace(/\/\*\*[\s\S]*?\*\//g, '')
  return [...code.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1])
}

// Described in the API reference, but on none of the recorded rows: the season
// is over, or the value was not known for these games.
const GAME_DETAILS = [
  'event_group', 'event_group_slug', 'season_type', 'season_year', 'season_week', 'venue_name',
  'venue_location', 'venue_neutral', 'home_record', 'away_record', 'home_seed', 'away_seed',
  'broadcast', 'weather', 'weather_temp', 'rescheduled_from', 'rescheduled_to',
]

const closingOdds = Object.values(recorded.closing.books).flatMap((book) => book.odds)

type Shape = [title: string, interfaces: string[], rows: object[], notRecorded: string[]]
const SHAPES: Shape[] = [
  // The last list: fields the API reference describes, but none of these rows has.
  [
    'odds.get()', ['NestedRefs', 'NormalizedOdds'], recorded.odds,
    ['home_pitcher', 'away_pitcher', 'market_label', 'polymarket_resolution', 'season_type'],
  ],
  ['odds.best()', ['BestOdds'], recorded.best, []],
  ['odds.comparison()', ['OddsComparisonRow'], recorded.comparison, ['player_name']],
  ['odds.batch()', ['OddsBatchEvent'], recorded.batchEvents, ['competition_ref']],
  ['odds.closing()', ['ClosingSnapshot'], [recorded.closing], ['continuity']],
  ['a sportsbook in odds.closing()', ['ClosingBook'], Object.values(recorded.closing.books), []],
  ['a price in odds.closing()', ['ClosingOdd'], closingOdds, ['player_name', 'stat_category']],
  ['events.list()', ['EventBase', 'Event'], recorded.events, [...GAME_DETAILS, 'game_state']],
  [
    'events.get()', ['EventBase', 'EventDetail'], recorded.eventDetails,
    [...GAME_DETAILS, 'home_rotation_number', 'away_rotation_number', 'source', 'last_seen'],
  ],
  ['events.markets()', ['Market'], recorded.eventMarkets, []],
  ['sports.list()', ['Sport'], recorded.sports, []],
  ['leagues.list()', ['League'], recorded.leagues, []],
  ['account.me()', ['AccountInfo'], [recorded.account], []],
  ['account.usage()', ['AccountUsage'], [recorded.usage], []],
  ['ev.get()', ['EVOpportunity'], recorded.ev, ['is_suspended', 'suspended_since']],
  ['arbitrage.get()', ['ArbitrageOpportunity'], recorded.arbitrage, []],
  ['a leg of arbitrage.get()', ['ArbitrageLeg'], recorded.arbitrage.flatMap((row) => row.legs), []],
  ['middles.get()', ['MiddleOpportunity'], recorded.middles, []],
  ['a side of middles.get()', ['MiddleSide'], recorded.middles.flatMap((row) => [row.side1, row.side2]), []],
  ['another book of middles.get()', ['MiddleAlternative'], recorded.middles.flatMap((row) => row.alt_side1 ?? []), []],
  ['a low-hold row', ['LowHoldOpportunity'], recorded.lowHold, []],
  ['a side of a low-hold row', ['LowHoldSide'], recorded.lowHold.flatMap((row) => [row.side1, row.side2]), []],
  ['pagination', ['Pagination'], recorded.pages, ['warning']],
]

describe('declared fields against recorded rows', () => {
  it.each(SHAPES)('%s: every declared field is one the API sends', (_, interfaces, rows, notRecorded) => {
    expect(rows.length).toBeGreaterThan(0)
    const sent = new Set(rows.flatMap((row) => Object.keys(row)))
    const declared = interfaces.flatMap(declaredFields)
    expect(declared.filter((field) => !sent.has(field)).sort()).toEqual([...notRecorded].sort())
  })

  it('no field of any row type is camelCase', () => {
    const names = SHAPES.flatMap(([, interfaces]) => interfaces.flatMap(declaredFields))
    expect(names.length).toBeGreaterThan(300)
    expect(names.filter((name) => /[A-Z]/.test(name))).toEqual([])
  })
})
