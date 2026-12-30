/**
 * SharpAPI TypeScript SDK
 *
 * Official TypeScript/JavaScript client for the SharpAPI real-time sports odds API.
 *
 * @example
 * ```typescript
 * import { SharpAPI } from '@sharp-api/client'
 *
 * const api = new SharpAPI('sk_xxx')
 *
 * // REST API
 * const odds = await api.odds.get({ league: 'NBA' })
 * const arbitrage = await api.arbitrage.get()
 * const ev = await api.ev.get({ min_ev: 3 })
 *
 * // SSE Streaming (requires WebSocket add-on)
 * const stream = api.stream.odds({ league: 'NBA' })
 * stream.on('odds:update', ({ data }) => console.log(data.book, data.odds))
 * stream.connect()
 * ```
 *
 * @packageDocumentation
 */

// =============================================================================
// Configuration
// =============================================================================

/**
 * How the SDK presents the API key on REST requests.
 *
 * - `'x-api-key'` (default): sends `X-API-Key: <apiKey>`. Matches the
 *   historical behaviour of the SDK and is the recommended choice for
 *   most users.
 * - `'bearer'`: sends `Authorization: Bearer <apiKey>` instead. Use this
 *   when the request travels through an IAM / SSO layer or an API
 *   gateway / corporate proxy that strips custom headers (`X-*`) but
 *   preserves the standard `Authorization` header.
 *
 * SSE and WebSocket auth are unaffected by this setting — those
 * transports always pass the key as the `?api_key=` query parameter
 * because browsers cannot set custom headers on `EventSource` or
 * `WebSocket` connections.
 */
export type AuthMethod = 'x-api-key' | 'bearer'

export interface SharpAPIConfig {
  /** API key (sk_xxx format) */
  apiKey: string
  /** Base URL (default: https://api.sharpapi.io) */
  baseUrl?: string
  /** Request timeout in ms (default: 30000) */
  timeout?: number
  /**
   * Auth header to use on REST requests (default: `'x-api-key'`).
   *
   * Set to `'bearer'` to send `Authorization: Bearer <apiKey>` instead
   * of `X-API-Key: <apiKey>` — useful behind IAM / SSO layers and API
   * gateways that strip non-standard headers. SSE and WebSocket
   * transports are unaffected (they always use `?api_key=` query).
   */
  authMethod?: AuthMethod
}

const DEFAULT_CONFIG = {
  baseUrl: 'https://api.sharpapi.io',
  timeout: 30000,
  authMethod: 'x-api-key' as AuthMethod,
}

// =============================================================================
// API Response Types
// =============================================================================

/** Optional body filters for `odds.batch()` */
export interface OddsBatchFilters {
  /** One sportsbook ID. The API does not take a list here. */
  sportsbook?: string
  /** One market ID. The API does not take a list here. */
  market?: string
  market_segment?: string
  competition_ids?: string[]
  include_futures?: boolean
  /**
   * The format in which the API sends the price, American when omitted. Each
   * row has all three prices either way: the client works out the other two.
   */
  odds_format?: OddsFormat
}

/** One event group in a batch response; each odds row is a GET /odds row plus `market_label`. */
export interface OddsBatchEvent {
  event_id: string
  event_name: string
  sport: string
  league: string
  start_time: string
  is_live: boolean
  competition_ref?: unknown
  odds: NormalizedOdds[]
}

export interface OddsBatchResponse {
  /** An event without odds, or an ID the API does not know, is left out. */
  data: { events: OddsBatchEvent[] }
  updated_at?: string
}

/** Pagination of a list answer: `pagination` on {@link APIResponse}. */
export interface Pagination {
  limit: number
  offset: number
  /** Rows on this page. */
  count?: number
  /** Rows in the whole result. Not every endpoint sends it: `/odds` does not. */
  total?: number
  /** Whether there is a next page. */
  has_more: boolean
  /** `offset` of the next page, `null` on the last page. */
  next_offset: number | null
  /** Pass it as `cursor` to get the next page. Not every endpoint sends one. */
  next_cursor?: string | null
  /** Set when the API adjusted the request, for example a `limit` above 200. */
  warning?: string
}

/** Why an odds or events page is empty: `meta.store` on {@link APIResponse}. */
export interface StoreReadiness {
  ready: boolean
  /**
   * `no_match`: nothing matches your filters now. Any other value: the data is
   * not loaded completely, try again.
   */
  reason: 'no_match' | 'warming' | 'store_empty' | (string & {})
  /** When you asked for one event that has ended: `final` or `gone`. */
  event_status?: 'final' | 'gone' | (string & {})
  /** ISO 8601 end of that event, with `event_status: 'final'`. */
  completed_at?: string
  [key: string]: unknown
}

/** Standard API response wrapper */
export interface APIResponse<T> {
  data: T
  /** On every list that has pages. */
  pagination?: Pagination
  /** Server time of the answer (RFC 3339). */
  updated_at?: string
  meta?: {
    /** On `/odds`, when the request covers two or more sportsbooks. */
    books?: {
      /** The sportsbooks the request covers. */
      in_scope: string[]
      /** Rows per sportsbook on this page. */
      in_page: Record<string, number>
      reason?: string
      selected?: string[]
    }
    /** On an empty page of `/odds` or `/events`: why it is empty. */
    store?: StoreReadiness
    [key: string]: unknown
  }
}

// =============================================================================
// Error Codes
// =============================================================================
//
// The canonical error-code set is defined server-side. Every HTTP error
// response and every WebSocket "error" frame carries a `code` string
// from one of the two unions below. When the server adds a new code,
// mirror it here and in the Python SDK.

/**
 * HTTP API error codes — returned in the `error.code` field of non-2xx
 * REST responses (see {@link APIError}).
 *
 * Note: `unauthorized` and `invalid_token` are distinct from
 * `invalid_api_key`:
 *   - `invalid_api_key`  — malformed or unknown `sk_...` API key on a
 *                          regular API endpoint.
 *   - `unauthorized`     — the caller is not permitted to use this
 *                          endpoint.
 *   - `invalid_token`    — a session token is invalid or expired.
 */
export type APIErrorCode =
  | 'backpressure'
  | 'concurrent_request_cap'
  | 'disabled_api_key'
  | 'expired_api_key'
  | 'gone'
  | 'internal_error'
  | 'invalid_api_key'
  | 'invalid_token'
  | 'method_not_allowed'
  | 'missing_api_key'
  | 'not_found'
  | 'not_ready'
  | 'offset_too_large'
  | 'rate_limited'
  | 'service_unavailable'
  | 'tier_restricted'
  | 'too_many_streams'
  | 'unauthorized'
  | 'unknown_endpoint'
  | 'upstream_error'
  | 'validation_error'

/**
 * WebSocket frame error codes — carried in the `code` field of `"error"`
 * messages sent over the WS stream (see {@link WebSocketMessage}). These
 * are distinct from HTTP codes because the transport and recovery paths
 * differ.
 */
export type WSErrorCode =
  | 'already_authenticated'
  | 'channel_not_subscribed'
  | 'invalid_filter'
  | 'invalid_message'
  | 'missing_channels'
  | 'missing_token'
  | 'not_authenticated'
  | 'resync_in_progress'
  | 'resync_rate_limited'
  | 'unknown_message_type'

/**
 * Runtime lookup table for every HTTP error code. Useful for exhaustive
 * switch statements and runtime validation (e.g. `code in API_ERROR_CODES`).
 */
export const API_ERROR_CODES: Record<APIErrorCode, APIErrorCode> = {
  backpressure: 'backpressure',
  concurrent_request_cap: 'concurrent_request_cap',
  disabled_api_key: 'disabled_api_key',
  expired_api_key: 'expired_api_key',
  gone: 'gone',
  internal_error: 'internal_error',
  invalid_api_key: 'invalid_api_key',
  invalid_token: 'invalid_token',
  method_not_allowed: 'method_not_allowed',
  missing_api_key: 'missing_api_key',
  not_found: 'not_found',
  not_ready: 'not_ready',
  offset_too_large: 'offset_too_large',
  rate_limited: 'rate_limited',
  service_unavailable: 'service_unavailable',
  tier_restricted: 'tier_restricted',
  too_many_streams: 'too_many_streams',
  unauthorized: 'unauthorized',
  unknown_endpoint: 'unknown_endpoint',
  upstream_error: 'upstream_error',
  validation_error: 'validation_error',
} as const

/** Runtime lookup table for every WebSocket-frame error code. */
export const WS_ERROR_CODES: Record<WSErrorCode, WSErrorCode> = {
  already_authenticated: 'already_authenticated',
  channel_not_subscribed: 'channel_not_subscribed',
  invalid_filter: 'invalid_filter',
  invalid_message: 'invalid_message',
  missing_channels: 'missing_channels',
  missing_token: 'missing_token',
  not_authenticated: 'not_authenticated',
  resync_in_progress: 'resync_in_progress',
  resync_rate_limited: 'resync_rate_limited',
  unknown_message_type: 'unknown_message_type',
} as const

/**
 * @deprecated The server collapsed `bad_request` and `invalid_request`
 * into {@link APIErrorCode} `'validation_error'` on 2026-04-22. These
 * aliases exist only for consumers still branching on the old strings —
 * both resolve to `'validation_error'` at runtime. Will be removed in a
 * future major release.
 */
export const DEPRECATED_API_ERROR_CODES = {
  /** @deprecated Use `'validation_error'`. */
  bad_request: 'validation_error',
  /** @deprecated Use `'validation_error'`. */
  invalid_request: 'validation_error',
} as const

/** Standard API error response */
export interface APIError {
  error: {
    /** Canonical error code — one of {@link APIErrorCode}. Typed as a
     * widened string to tolerate unknown future codes without breaking
     * older SDK builds. */
    code: APIErrorCode | (string & {})
    message: string
    retry_after?: number
  }
}

/** A price format: `probability` is the implied probability, 0 to 1. */
export type OddsFormat = 'american' | 'decimal' | 'probability'

/** How the bookmaker's margin is taken out of the sharp book's prices. */
export type DevigMethod =
  | 'power'
  | 'multiplicative'
  | 'additive'
  | 'worst_case'
  | 'best_case'

/** A price in several formats, as on `odds.best()` rows. */
export interface OddsValue {
  american: number
  decimal: number
  /** Implied probability (0 to 1). */
  odds_probability: number
  /** @deprecated Same value as `odds_probability`. */
  probability: number
}

// =============================================================================
// Nested reference objects
// =============================================================================
//
// These structured ref objects ship alongside the flat fields on odds rows
// (`home`, `away`, `sport_ref`, `league_ref`, `market_ref`, `sportsbook_ref`).
// All fields are optional: a reference the API cannot resolve is left out.

/** Structured team reference attached to `home` / `away`.
 *
 * `abbreviation` is only present for team-sport entities; absent
 * for individual-sport competitors (tennis players, MMA fighters, etc).
 *
 * Optional metadata fields (`logo`, `city`, `mascot`, `conference`,
 * `division`) are populated for most major-league teams, but not all.
 * All five are additive — older servers (and 0.3.0 client code) keep
 * working unchanged. */
export interface TeamRef {
  id?: string
  numerical_id?: number
  name?: string
  abbreviation?: string
  logo?: string
  city?: string
  mascot?: string
  conference?: string
  division?: string
}

/** Structured sport reference attached to `sport_ref`. */
export interface SportRef {
  id?: string
  name?: string
  numerical_id?: number
}

/** Structured reference for league / market / sportsbook objects.
 *
 * Used by `league_ref`, `market_ref`, and `sportsbook_ref` on odds rows. */
export interface EntityRef {
  id?: string
  label?: string
  numerical_id?: number
}

/** The structured references on an odds row, each present when resolved. */
export interface NestedRefs {
  home?: TeamRef
  away?: TeamRef
  sport_ref?: SportRef
  league_ref?: EntityRef
  market_ref?: EntityRef
  sportsbook_ref?: EntityRef
}

/** Season phase as reported by the API. */
export type SeasonType = 'Preseason' | 'Regular Season'

/**
 * One sportsbook's price on one outcome, as `odds.get()` returns it.
 *
 * Field names are the API's own (snake_case): the client hands rows over
 * exactly as they arrive.
 */
export interface NormalizedOdds extends NestedRefs {
  id: string
  sportsbook: string
  event_id: string
  /** The event's stable UUID, the same on every endpoint. */
  event_uuid?: string
  /** The sportsbook's own event ID, when distinct from `event_id`. */
  external_event_id?: string
  sport: string
  league: string
  /**
   * Home team as this sportsbook lists it. Sportsbooks can disagree about home
   * and away, above all at neutral sites, so compare teams across sportsbooks
   * by ID (`home.id`, `away.id`).
   */
  home_team: string
  away_team: string
  /**
   * Slug of the team this row's price is on, e.g. `philadelphia_76ers`. Only on
   * single-team rows (moneyline, spread and team totals).
   */
  team_id?: string
  market_type: string
  /** Contest segment, such as `full_game` or `1st_half`. */
  market_segment?: string
  /** Name of the market, such as `Moneyline`. On `odds.batch()` rows only. */
  market_label?: string
  /**
   * The sportsbook's own market name. Only on catch-all market types such as
   * `game_prop`, `player_prop` and `binary`.
   */
  market_name?: string
  /** The sportsbook's own market ID. */
  market_id?: string
  /**
   * A market ID that is the same in every US state. FanDuel rows only: use it
   * with `selection_id` to build a FanDuel bet-slip link.
   */
  external_market_id?: string
  /**
   * The outcome this price is on: a team name on moneyline and spread markets,
   * `Over` or `Under` on totals. On player props it is the side, and
   * `player_name` has the player.
   */
  selection: string
  /**
   * The side of the outcome in one standard form, such as `home`, `over` or
   * `yes`. Combined markets join two values, such as `home_over`. Do not reject
   * a value you do not know.
   */
  selection_type:
    | 'home'
    | 'away'
    | 'over'
    | 'under'
    | 'draw'
    | 'home_draw'
    | 'away_draw'
    | 'home_away'
    | (string & {})
  /** The sportsbook's own ID of this outcome. */
  selection_id?: string
  /** The side this price is on when `selection_type` is a combined value. */
  team_side?: 'home' | 'away' | 'draw'
  odds_american: number
  odds_decimal: number
  /** Implied probability (0 to 1) of the price. */
  odds_probability: number
  /** Point spread or total; `null` on markets without a line. */
  line?: number | null
  /** Whether `line` is this sportsbook's own main line. */
  is_main_line?: boolean
  /** Whether `line` differs from this sportsbook's own main line. */
  is_alternate_line?: boolean
  /**
   * Identifies the rows that are the sides of one price: they share it within
   * one event, sportsbook, `market_type` and `market_segment`.
   */
  grouping_key?: string
  /**
   * @deprecated The API removes this field on January 20, 2027. Use
   * `start_time` from `events.list()` or `odds.batch()`.
   */
  event_start_time: string
  is_live: boolean
  /**
   * Whether the market is open for betting. `false` when it is suspended or
   * closed and the price is frozen. Read a missing value as `true`.
   */
  is_active?: boolean
  /** `true` when a pre-game price was not updated before the start. */
  is_stale_pregame_price?: boolean
  /**
   * Season phase. Omitted by the API when unknown (a league without a
   * calendar, a date outside it, or no start time); absent never means regular
   * season.
   */
  season_type?: SeasonType
  /**
   * ISO 8601 time SharpAPI last refreshed this row. It moves on every refresh,
   * also when the price did not change: see `price_updated_at` for that.
   */
  timestamp: string
  /** ISO 8601 time this row's price was last updated. */
  price_updated_at?: string
  /** Link that opens the event or bet slip at the sportsbook. */
  deep_link?: string
  /** `true` on any market about one named player. */
  is_player_prop?: boolean
  /** Player name (player prop markets only). */
  player_name?: string | null
  /** Stat category (player prop markets only). */
  stat_category?: string | null
  /** MLB only: starting pitcher, when the sportsbook publishes one. */
  home_pitcher?: string
  /** MLB only: starting pitcher, when the sportsbook publishes one. */
  away_pitcher?: string
  /**
   * The largest bet you can place on this row: a sportsbook's maximum bet in
   * USD, or on an exchange the money waiting at the best price, in
   * `size_currency`. Omitted when no size is published, which does not mean
   * zero.
   */
  max_bet?: number
  /** Currency (ISO 4217) of `max_bet`, `best_bid_liquidity` and `total_liquidity` on exchange rows. */
  size_currency?: string
  /** Exchanges only: money waiting at the published price, in `size_currency`. */
  best_bid_liquidity?: number
  /** Exchanges only: money waiting in the whole order book, in `size_currency`. */
  total_liquidity?: number
  /** Exchanges only: matched volume on this selection. */
  volume?: number
  /** Exchanges only: matched volume of the last 24 hours. */
  volume_24h?: number
  /** Exchanges only: outstanding open interest. */
  open_interest?: number
  /**
   * Exchange last trade print: the price this selection last traded at on the
   * exchange, in American format. Exchanges only (Smarkets). The API sends all
   * four `last_trade_*` fields or none of them; absent means no known trade.
   * Most rows carry none, and a print can be hours or days old on a thinly
   * traded market: read `last_trade_at` before using the price.
   */
  last_trade_american?: number
  /** The same last traded price in decimal format. */
  last_trade_decimal?: number
  /**
   * The exchange's own figure for the last traded price, as an implied
   * probability strictly between 0 and 1. The other two prices are converted
   * from it.
   */
  last_trade_probability?: number
  /** ISO 8601 UTC time of that trade. */
  last_trade_at?: string
  /**
   * The exchange a price comes from, on sportsbooks that resell exchange
   * markets, such as Robinhood.
   */
  exchange?: string
  /** The exchange's own token or market ID, for order routing. */
  exchange_token_id?: string
  /** Polymarket only: how the market was resolved, once it has ended. */
  polymarket_resolution?:
    | 'settled_normal'
    | 'voided'
    | 'disputed'
    | 'proposed'
    | 'unknown'
    | (string & {})
}

/** One sportsbook's price inside a {@link BestOdds} row. */
export interface BestOddsBook {
  /** Same value as `sportsbook`. */
  book: string
  sportsbook: string
  odds: { american: number; decimal: number }
  /** Payout edge against the consensus price, in percent. */
  edge: number
}

/**
 * One outcome's best price across the sportsbooks of your plan, with the
 * consensus price and each sportsbook's price. Returned by `odds.best()`.
 */
export interface BestOdds {
  event_id: string
  event_name: string
  sport: string
  league: string
  market_type: string
  /** Contest segment, such as `full_game` or `1st_half`. */
  market_segment?: string
  selection: string
  /** The side of the outcome, as on {@link NormalizedOdds}. */
  selection_type?: string
  /** Point spread or total; `null` on markets without a line. */
  line: number | null
  is_main_line: boolean
  /** Player name (player prop markets only). */
  player_name?: string
  /** Stat category (player prop markets only). */
  stat_category?: string
  best_odds: OddsValue
  /** Consensus price across sportsbooks, vig included. */
  consensus_odds: OddsValue
  /**
   * Market hold in percent, from the consensus prices of both sides. `0` when
   * the other side is not priced.
   */
  market_hold: number
  /** Sportsbook with the best price. */
  best_book: string
  all_books: BestOddsBook[]
  /** ISO 8601 time SharpAPI last refreshed this row, not when a price changed. */
  timestamp: string
  /** ISO 8601 time the best price was last updated. */
  price_updated_at?: string
}

/** One sportsbook's price inside an {@link OddsComparisonRow}. */
export interface OddsComparisonBook {
  sportsbook: string
  odds_american: number
  odds_decimal: number
  /** ISO 8601 time SharpAPI last refreshed this price. */
  timestamp: string
  /** ISO 8601 time this price was last updated. */
  price_updated_at?: string
}

/**
 * One outcome of an event with every sportsbook's price, best price first.
 * Returned by `odds.comparison()`.
 */
export interface OddsComparisonRow {
  market_type: string
  selection: string
  line: number | null
  /** Player prop markets only. */
  player_name?: string
  books: OddsComparisonBook[]
  /** Hold in percent per sportsbook. Omitted when none prices the other side. */
  book_holds?: Array<{ sportsbook: string; hold: number }>
}

/** +EV (Expected Value) opportunity */
export interface EVOpportunity {
  id: string
  event_id?: string | null
  /** Same value as `event_id`. */
  game_id: string | null
  /** The sportsbook's own event ID. */
  external_event_id: string | null
  event_name: string
  sport: string
  league: string
  home_team: string | null
  away_team: string | null
  /** Scheduled start (ISO 8601). */
  start_time: string | null
  is_live: boolean
  market_type: string
  /** Contest segment, such as `full_game` or `1st_half`. */
  market_segment?: string
  market_id?: string | null
  /**
   * A market ID that is the same in every US state. FanDuel rows only: use it
   * with `selection_id` to build a FanDuel bet-slip link. `null` elsewhere.
   */
  external_market_id?: string | null
  selection: string
  /** The selection with its line, such as `Over 27.5`. */
  display_selection?: string
  /** The sportsbook's own ID of this outcome. */
  selection_id: string | null
  /** The side this price is on. */
  team_side?: 'home' | 'away' | 'draw' | 'over' | 'under'
  line: number | null
  /** Whether `line` differs from the sportsbook's own main line. */
  is_alternate_line?: boolean
  /** Sportsbook offering this price. */
  sportsbook: string
  /** All sportsbooks that offer this +EV selection now. */
  sportsbooks?: string[]
  odds_american: number
  odds_decimal: number
  /** Implied probability (0 to 1) of the price, vig included. */
  odds_probability?: number
  /**
   * Expected value in percent (`4.2` is 4.2% EV). `null` while `is_suspended`
   * is `true`, as are `fair_probability`, `no_vig_odds`, `kelly_percent` and
   * `market_width`.
   */
  ev_percentage: number | null
  /** Fair (no-vig) American odds. */
  no_vig_odds: number | null
  /** Fair (no-vig) probability, 0 to 1. */
  fair_probability: number | null
  /** The other side's fair probability on a two-way market, `null` elsewhere. */
  partner_fair_probability?: number | null
  /** Full Kelly stake in percent of bankroll (`2.1` is 2.1%). */
  kelly_percent: number | null
  /** Confidence score, 0 to 100. */
  confidence: number
  /**
   * Quality label, best first: `A`, `B` or `C`. Omitted on suspended rows.
   */
  quality_tier?: 'A' | 'B' | 'C'
  /** Sportsbook whose price the fair odds come from, such as `pinnacle`. */
  sharp_book: string
  devig_method: string
  /** Number of sharp sportsbooks that priced this market. */
  cross_ref_count?: number
  /**
   * How far the sharp sportsbooks' fair probabilities lie apart, in percentage
   * points. `null` with fewer than two.
   */
  cross_ref_dispersion?: number | null
  /** `true` when only one sharp sportsbook priced a period market. */
  single_sharp_period?: boolean
  /** Number of sportsbooks offering this market. */
  book_count: number
  /** Spread between the best and worst odds across sportsbooks. */
  market_width: number | null
  /** Whether an arbitrage also exists for this market. */
  arb_available: boolean
  /** Arbitrage profit in percent, if there is one. */
  arb_profit: number | null
  is_player_prop: boolean
  player_name: string | null
  /** The player's ID, the same at every sportsbook. `null` when not known. */
  player_id: string | null
  stat_category: string | null
  /** Link to the bet slip at the sportsbook. */
  deep_link?: string | null
  /**
   * Whether the price has been unchanged for more than 60 minutes (30 seconds
   * when live).
   */
  line_unchanged: boolean
  /** @deprecated Use `line_unchanged`. */
  possibly_stale: boolean
  /** Age in seconds of the oldest odds when the EV was calculated. */
  oldest_odds_age_seconds: number | null
  /** Warning flags such as `LINE_UNCHANGED`, `[]` when there are none. */
  warnings: string[]
  /** Estimated seconds until the sportsbook follows the sharp move. */
  est_correction_s?: number | null
  /**
   * `true` while the sharp price is suspended during a live game: the bet is
   * still offered, but its edge is not known. The row keeps its `id`. Absent on
   * every other row.
   */
  is_suspended?: boolean
  /** Unix seconds when the suspension began; only with `is_suspended`. */
  suspended_since?: number
  /** ISO 8601 time this bet was first seen as +EV. */
  first_seen_at?: string
  /** ISO 8601 time this row was last updated. */
  detected_at: string
}

/** Arbitrage opportunity leg */
export interface ArbitrageLeg {
  sportsbook: string
  selection: string
  line?: number | null
  odds_american: number
  odds_decimal: number
  /** Implied probability (0 to 1) of the price, vig included. */
  odds_probability: number
  /** Recommended stake in percent of the total. */
  stake_percent: number
  /**
   * The largest bet you can place on this leg: a sportsbook's maximum bet in
   * USD, or on an exchange the money waiting at the best price, in
   * `size_currency`. Omitted when no size is published, which does not mean
   * zero.
   */
  max_bet?: number
  /** Currency (ISO 4217) of `max_bet` on an exchange leg. */
  size_currency?: string
  /**
   * ISO 8601 time this leg's price was last updated, as on `odds.get()`.
   * `null` when that row is gone.
   */
  price_updated_at?: string | null
  /** ID of the odds row behind this leg, as on `odds.get()`. */
  odds_id?: string
  /** The sportsbook's own event ID. */
  external_event_id: string | null
  /** The sportsbook's own ID of this outcome. */
  selection_id: string | null
  /** The sportsbook's own market ID. */
  market_id: string | null
  /**
   * A market ID that is the same in every US state. FanDuel legs only: use it
   * with `selection_id` to build a FanDuel bet-slip link. Empty elsewhere.
   */
  external_market_id?: string
  /** Link that opens this bet at the sportsbook, `null` when it gives none. */
  deep_link: string | null
}

/** Arbitrage opportunity */
export interface ArbitrageOpportunity {
  id: string
  event_id: string
  event_name: string
  sport: string
  league: string
  /** Name of the league. */
  league_label?: string
  market_type: string
  /** Name of the market. */
  market_label?: string
  line: number | null
  is_alternate_line: boolean
  /** Scheduled start (ISO 8601). */
  start_time: string | null
  is_live: boolean
  /** Guaranteed profit in percent, before costs. */
  profit_percent: number
  /**
   * Always `profit_percent` minus 0.2, a flat allowance for costs. Exchange fees
   * are separate: where known, they are already taken out of the odds.
   */
  estimated_net_profit_percent: number
  /** Sum of the implied probabilities in percent: below 100 is an arbitrage. */
  implied_total: number
  /** Whether a +EV opportunity also exists for this market. */
  ev_available: boolean
  ev_percentage: number | null
  is_player_prop: boolean
  player_name: string | null
  stat_category: string | null
  /** Whether the market is a team total (every market type containing
   * `team_total`). */
  is_team_total: boolean
  /** The team whose total this is, on a team-total row; `null` on every other
   * row. */
  team_name: string | null
  /** Which side of the event `team_name` is. Only on a team-total row whose team
   * matched one of the event's teams. */
  team_side?: 'home' | 'away'
  legs: ArbitrageLeg[]
  /**
   * Whether a leg's price has been unchanged for more than 30 seconds (live
   * games only).
   */
  line_unchanged: boolean
  /** @deprecated Use `line_unchanged`. */
  possibly_stale: boolean
  /** Seconds since the oldest leg price last changed. */
  oldest_odds_age_seconds: number | null
  /** Warning flags such as `LIVE_GAME`, `[]` when there are none. */
  warnings: string[]
  /** ISO 8601 time this row was last updated. */
  detected_at: string
}

/**
 * Live game state for one event, merged across sportsbooks.
 *
 * Returned by `/api/v1/gamestate` and the `gamestate` stream channel.
 * Scores are consensus-merged with period-guarded outlier rejection;
 * `game_period` / `game_clock` are picked from the most-advanced book.
 *
 * Not present on EV / arbitrage / low-hold rows — correlate by `event_id`.
 *
 * Forward-compatible: source-specific fields pass through unchanged via
 * the index signature, so unknown fields are preserved rather than dropped.
 */
export interface GameState {
  home_score?: number | null
  away_score?: number | null
  game_period?: string | null
  game_clock?: string | null
  home_team?: string | null
  away_team?: string | null
  sport?: string | null
  primary_book?: string | null
  book_count?: number | null
  /** The primary book has stopped sending updates for this event. */
  stale?: boolean
  /** Game state for this sport has stopped updating. */
  aggregator_stale?: boolean
  /** Source-specific fields are preserved on the wire. */
  [key: string]: unknown
}

/**
 * Response shape for `/api/v1/gamestate`:
 * `{ basketball: { evt_abc: GameState, ... }, football: { ... } }`.
 */
export type GameStateMap = Record<string, Record<string, GameState>>

/** One side of a {@link MiddleOpportunity}. */
export interface MiddleSide {
  book: string
  selection: string
  /**
   * `over` or `under` on totals and player props, `null` on spreads, where
   * `selection` names the team.
   */
  selection_type: 'over' | 'under' | null
  line: number
  odds_american: number
  odds_decimal: number
  /** Implied probability (0 to 1) of the price, vig included. */
  odds_probability: number
  /** Fair (no-vig) probability of this side. */
  fair_probability: number
  /** Recommended stake in percent of the total. */
  stake_percent: number
  odds_age_seconds: number | null
  /** The sportsbook's own event ID. */
  external_event_id?: string | null
  /** The sportsbook's own market ID. */
  market_id?: string | null
  /** The sportsbook's own ID of this outcome. */
  selection_id?: string | null
  /** Link that opens this bet at the sportsbook, `null` when it gives none. */
  deep_link: string | null
}

/** Another sportsbook that offers one side of a middle at the same line. */
export interface MiddleAlternative {
  book: string
  /** American odds. */
  odds: number
  external_event_id?: string | null
  market_id?: string | null
  selection_id?: string | null
}

/** Middle opportunity */
export interface MiddleOpportunity {
  id: string
  event_id: string
  event_name: string
  sport: string
  league: string
  /** Name of the league. */
  league_label?: string
  market_type: string
  /** Name of the market. */
  market_label?: string
  home_team: string
  away_team: string
  /** Scheduled start (ISO 8601). */
  start_time: string | null
  is_live: boolean
  side1: MiddleSide
  side2: MiddleSide
  /** Other sportsbooks for side 1, best price first. */
  alt_side1?: MiddleAlternative[]
  /** Other sportsbooks for side 2, best price first. */
  alt_side2?: MiddleAlternative[]
  /** Gap between the two lines. */
  middle_size: number
  /** The numbers that fall in the middle. */
  middle_numbers: number[]
  /** Probability of landing in the middle. */
  middle_probability: number
  /** Expected value in dollars per $100 staked in total. */
  expected_value: number
  /** Expected value in percent of the total stake. */
  roi_percentage: number
  /** The loss when the middle misses; `0` on a guaranteed profit. */
  worst_case_loss: number
  /** Worst result per $100 staked in total. Positive on a guaranteed profit. */
  worst_case_pnl?: number
  /** Profit when both bets win. */
  best_case_profit: number
  break_even_percent: number
  /** Whether the middle makes a profit whatever the result. */
  is_guaranteed_profit: boolean
  guaranteed_roi: number | null
  /** Key numbers of the sport inside the middle, such as 3 and 7 in the NFL. */
  key_numbers: number[]
  key_number_probability: number
  /** Overall quality score. */
  quality_score: number
  /** Combined implied probability of both sides. */
  market_overround: number
  is_player_prop: boolean
  player_name: string | null
  stat_category: string | null
  is_team_total: boolean
  /** The team whose total this is, on team-total rows; `null` elsewhere. */
  team_name: string | null
  odds_age_seconds: number | null
  warnings: string[]
  /** ISO 8601 time this row was last updated. */
  detected_at: string
}

/** One side of a {@link LowHoldOpportunity}. */
export interface LowHoldSide {
  selection: string
  /** Sportsbooks with the best odds on this side. */
  books: string[]
  line: number | null
  odds_american: number
  odds_decimal: number
  /** Implied probability (0 to 1) of the price, vig included. */
  odds_probability: number
  /** Fair (no-vig) probability of this side. */
  fair_probability: number
  external_event_id?: string | null
  market_id?: string | null
  selection_id?: string | null
  /** Link that opens this bet at the first sportsbook in `books`. */
  deep_link: string | null
  /** The same link for each sportsbook in `books` that gives one. */
  deep_links: Record<string, string> | null
}

/** Low-hold opportunity (low-vig market) */
export interface LowHoldOpportunity {
  id: string
  event_id: string
  event_name: string
  sport: string
  league: string
  /** Name of the league. */
  league_label?: string
  market_type: string
  /** Name of the market. */
  market_label?: string
  line: number | null
  is_alternate_line: boolean
  home_team: string
  away_team: string
  /** Scheduled start (ISO 8601). */
  start_time: string | null
  is_live: boolean
  /** Hold (vig) in percent. Lower is better for bettors. */
  hold_percentage: number
  side1: LowHoldSide
  side2: LowHoldSide
  /** Third side of a three-way market, such as a soccer moneyline. */
  side3: LowHoldSide | null
  /** All sportsbooks that contribute to this opportunity. */
  all_books: string[]
  /** Confidence score, 0 to 100. */
  confidence: number
  is_player_prop: boolean
  player_name: string | null
  stat_category: string | null
  /** Whether the market is a team total (every market type containing
   * `team_total`). */
  is_team_total: boolean
  /** The team whose total this is, on a team-total row; `null` on every other
   * row. Both sides of a team-total row are this team's total: a team-total
   * pair whose team cannot be named is not listed. */
  team_name: string | null
  /** Which of the row's `home_team` / `away_team` is `team_name`. Only on a
   * team-total row whose team matched one of the event's teams. */
  team_side?: 'home' | 'away'
  odds_age_seconds: number
  possibly_stale: boolean
  /** ISO 8601 time this row was last updated. */
  detected_at: string
}

/** One of a sport's main markets, see {@link Sport}. */
export interface SportMainMarket {
  /** Market ID, as in the `market` filter. */
  id: string
  name: string
  numerical_id?: number
}

/** One sport, as listed by `sports.list()`. */
export interface Sport {
  id: string
  name: string
  /** Stable integer ID. Omitted for a sport that has none. */
  numerical_id?: number
  /** Matches with odds right now. Futures markets are not counted. */
  event_count: number
  /** Matches that are live right now. */
  live_count: number
  /** Whether the sport has matches with odds right now. */
  active?: boolean
  /** IDs of its leagues. */
  leagues: string[]
  /** The sport's one to three main markets, moneyline first. */
  main_markets: SportMainMarket[]
}

/** One league, as listed by `leagues.list()`. */
export interface League {
  id: string
  display_name: string
  /** Stable integer ID. Omitted for a league that has none. */
  numerical_id?: number
  /** ID of its sport. */
  sport: string
  gender?: 'men' | 'women' | 'mixed'
  region?: string
  /** Short region code, such as `USA` or `ENG`. */
  region_code?: string
  /** `true` for a simulated league. Omitted for real ones. */
  is_virtual?: boolean
  /** Matches with odds right now. Futures markets are not counted. */
  event_count: number
  /** Matches that are live right now. */
  live_count: number
  /** Whether the league has matches with odds right now. */
  active: boolean
}

/**
 * How long a sportsbook has had no data: the `outage` block on a
 * {@link Sportsbook} row whose `idle_reason` is `'feed_gap'`.
 */
export interface SportsbookOutage {
  /** `true` once the book has been unobserved for at least `threshold_hours`; `false` for a fresh gap. */
  extended: boolean
  /**
   * UTC time (RFC 3339) from which SharpAPI has seen no data for the book.
   * For a book that has never had data, the time SharpAPI started watching it.
   */
  unobserved_since: string
  /** Hours without data after which `extended` becomes `true`. */
  threshold_hours: number
}

/**
 * One sportsbook, as listed by `sportsbooks.list()` (`GET /sportsbooks`).
 * Keys are snake_case, exactly as the API sends them.
 */
export interface Sportsbook {
  /** Unique identifier. Use it in API filters such as `sportsbook`. */
  id: string
  /** Human-readable name. */
  display_name: string
  /** Short label for space-constrained displays; same as `display_name` when the book has no shorter label. */
  short_name: string
  /** Stable integer ID, never changed and never reused for another book. Omitted for a book that has none yet. */
  numerical_id?: number
  /**
   * Grouping label: `major_us`, `sharp`, `exchange` or `regional` today. More
   * values may be added. Not the same as `is_sharp`.
   */
  category: string
  /** Whether the book is considered a sharp, efficient market. */
  is_sharp: boolean
  /** Supports live (in-play) odds. */
  has_live_odds: boolean
  /** Supports player prop markets. */
  has_player_props: boolean
  /**
   * Which side of the market the prices are for. `'back'` on an ordinary book:
   * the price to bet on the selection. `'lay'` on an exchange's lay side: the
   * price to bet against it, which cannot be compared with back prices. Read
   * any value other than `'back'` as "not back prices".
   */
  pricing_model: 'back' | 'lay' | (string & {})
  /**
   * `true` for a daily fantasy pick'em product: its entries are not bets placed
   * at the quoted price, so keep these books apart from sportsbooks when
   * comparing prices. `false` on every other book.
   */
  is_pickem: boolean
  /**
   * Whether the book publishes per-selection bet limits (`max_bet` on odds
   * rows): `true` when at least one row in its current snapshot carries
   * `max_bet`, `false` when rows were observed and none do, `null` when no
   * rows have been observed. `null` is not `false`.
   */
  has_limits: boolean | null
  /** Regions the book covers: `US`, `UK`, `EU`, `AU`, `GLOBAL`. */
  regions: string[]
  /** Minimum subscription tier required for the book's data. */
  requires_tier: 'free' | 'hobby' | 'pro' | 'sharp' | (string & {})
  /** `'active'` or `'inactive'`; `'coming_soon'` for a book announced but not launched yet. */
  status: 'active' | 'inactive' | 'coming_soon' | (string & {})
  /** Number of matches (games) the book has odds for right now. Futures markets are not counted. */
  event_count: number
  /** ISO 8601 time of the book's last data update; `null` when there is none. */
  last_update: string | null
  /** `true` for a book that is announced but not launched yet. */
  coming_soon: boolean
  /**
   * `true` when the book is backed by odds data the API is serving right now.
   * `false` for a book not launched yet, an `inactive` book, or a selectable
   * book with no data at the moment (see `idle_reason`). It does not say how
   * long a book has been without data.
   */
  currently_serving: boolean
  /**
   * Why a book with no data has none, when known. `'no_demand'`: no customer
   * has it selected, and selecting it starts it again. `'feed_gap'`: it is
   * selected but has no data, because it is starting up or its feed is
   * interrupted. `'paused'`: SharpAPI has temporarily switched it off; not an
   * outage, no resume date. `null` in every other case; do not read it as a
   * fault. More values may be added: treat one you do not recognise as `null`.
   */
  idle_reason: 'no_demand' | 'feed_gap' | 'paused' | (string & {}) | null
  /**
   * How long the book has had no data. An object only on a `'feed_gap'` row,
   * and only when SharpAPI has evidence of when the data stopped; `null` on
   * every other row.
   */
  outage: SportsbookOutage | null
  /**
   * Link to the book's logo, a square PNG; `null` when no logo is available
   * for the book yet. The API sends it on every row. It is optional here only
   * so that a hand-built `Sportsbook`, a test mock for example, need not
   * supply it.
   */
  logo?: string | null
}

/** One market of an event, as `events.markets()` lists it. */
export interface Market {
  /** Market ID, as in the `market` filter. */
  market_type: string
  /** Name of the market. */
  market_label: string
  selection_count: number
  book_count: number
  /** Sportsbooks that price this market. */
  books: string[]
}

/** One team in one league, as the API's `/teams` endpoint lists it. Fields
 * that are not known for the team are omitted. */
export interface Team {
  id?: string
  name: string
  sport: string
  league: string
  abbreviation?: string
  /** Stable integer ID. */
  numerical_id?: number
  logo?: string
  city?: string
  mascot?: string
  /** Short name, such as `Milan` for AC Milan. */
  nickname?: string
  conference?: string
  division?: string
  /** Primary team color as `#RRGGBB`. */
  primary_color?: string
  /** Secondary team color as `#RRGGBB`. */
  secondary_color?: string
  event_count: number
}

/**
 * Event lifecycle state.
 *
 * - `upcoming` / `live` — what `events.list()` returns unfiltered.
 * - `postponed` — the game will be played on another day, as a new event with
 *   its own ID (`rescheduled_to`). The list returns it for 24 hours after its
 *   original start time, `events.get()` for longer.
 * - `final` — a completed event. The `/events` list returns it only under
 *   the API's `?status=final` query (not a field of `EventsParams`);
 *   `events.get()` returns it for any completed event.
 * - `unconfirmed` — returned by `events.get()` only: the live feed dropped
 *   the game before an end-of-game frame, so its last score is not known to
 *   be the final one. No list or filter carries it.
 */
export type EventStatus =
  | 'upcoming'
  | 'live'
  | 'postponed'
  | 'final'
  | 'unconfirmed'

/** Last score the live feed showed before it dropped an `unconfirmed` event. */
export interface EventLastSeen {
  home_score: number
  away_score: number
  /** `"sets"` for set-scored sports (tennis, volleyball, ...), else `"points"`. */
  score_type?: string
  game_period?: string
  game_clock?: string
  /** ISO 8601 — when the live feed last showed the event. */
  seen_at: string
}

/** Final result of an event, see {@link EventDetail}. */
export interface EventResult {
  event_id: string
  sport: string
  league: string
  home_team: string
  away_team: string
  /** A set count when `score_type` is `sets`. */
  final_home_score: number
  /** A set count when `score_type` is `sets`. */
  final_away_score: number
  /** Omitted when the winner cannot be determined. */
  winner?: 'home' | 'away' | 'draw'
  score_type?: 'points' | 'sets'
  /** Final score per period, such as `Q1` or `1H`. */
  period_scores?: Record<string, { home: number; away: number }>
  event_completed_at: string
}

/** What `events.list()` and `events.get()` rows have in common. */
export interface EventBase {
  id: string
  /** Earlier IDs of this event. Omitted when there are none. */
  previous_ids?: string[]
  /** The sportsbooks' own event IDs, by sportsbook. */
  external_ids?: Record<string, string>
  sport: string
  league: string
  home_team: string
  away_team: string
  /** The home side as a team object; only `name` for a team without an ID. */
  home_competitors?: TeamRef[]
  /** The away side as a team object; only `name` for a team without an ID. */
  away_competitors?: TeamRef[]
  /** ISO 8601. Omitted when not known, as on most finished events. */
  start_time?: string
  /** ISO 8601. On `final` events only. */
  completed_at?: string
  /** `true` when `status` is `live`. */
  is_live: boolean
  /** Number of sportsbooks with at least one live price on this event. */
  live_book_count: number
  /** Card or tournament name, such as `UFC Fight Night`. */
  event_group?: string
  /** `event_group` in URL-safe form. */
  event_group_slug?: string
  /**
   * Season phase. Omitted by the API when unknown (a league without a
   * calendar, a date outside it, or no start time); absent never means regular
   * season.
   */
  season_type?: SeasonType
  /** The year the season starts: `"2026"` for the 2026-27 NBA season. */
  season_year?: string
  season_week?: string
  venue_name?: string
  venue_location?: string
  /** Whether the game is at a neutral site. */
  venue_neutral?: boolean
  home_record?: string
  away_record?: string
  home_seed?: number
  away_seed?: number
  home_rotation_number?: number
  away_rotation_number?: number
  /** TV networks that carry the game. */
  broadcast?: string
  weather?: string
  /** Degrees Fahrenheit. */
  weather_temp?: number
  /** ID of the event this one was rescheduled from. */
  rescheduled_from?: string
  /** ID of the event this one was rescheduled to. */
  rescheduled_to?: string
  /**
   * When the event's `start_time`, `status`, teams or `league` last changed.
   * Odds updates do not move it.
   */
  updated_at?: string
}

/** Event info, as `events.list()` returns it */
export interface Event extends EventBase {
  /** Stable UUID, the same as `event_uuid` on odds rows. */
  uuid?: string
  status: EventStatus
  /** Number of sportsbooks with odds on this event. */
  book_count: number
  /** IDs of those sportsbooks. */
  books: string[]
  market_count?: number
  /** Market types with odds on this event. */
  markets: string[]
  game_state?: GameState
}

/** One event in full, as `events.get()` returns it. */
export interface EventDetail extends EventBase {
  status: EventStatus
  event_type: 'fixture' | 'outright' | 'unknown' | (string & {})
  /** Sportsbooks with odds on this event. */
  books: Array<{
    id: string
    name: string
    market_count: number
    last_update: string
  }>
  /** Markets with odds on this event. */
  markets: Array<{
    type: string
    selection_count: number
    book_count: number
  }>
  /** On `final` events, for a key with the Game State add-on. */
  result?: EventResult
  /**
   * On `final` and `unconfirmed` events: whether your key gets the score.
   */
  result_access?: 'granted' | 'requires_game_state_addon'
  /** `confirmed` when another source confirmed the result afterwards. */
  source?: string
  /**
   * Present only on an `unconfirmed` event, and only for a key with the Game
   * State add-on. It is not a final result.
   */
  last_seen?: EventLastSeen
}

/** Subscription tier identifier */
export type SubscriptionTier = 'free' | 'hobby' | 'pro' | 'sharp' | 'enterprise'

/** One closing price, inside a {@link ClosingBook}. */
export interface ClosingOdd {
  sportsbook: string
  market_type: string
  /** The sportsbook's own market ID. */
  market_id?: string
  /** Contest segment, such as `full_game` or `1st_half`. */
  market_segment?: string
  selection: string
  /** The side of the outcome, as on {@link NormalizedOdds}. */
  selection_type:
    | 'home'
    | 'away'
    | 'over'
    | 'under'
    | 'draw'
    | 'home_draw'
    | 'away_draw'
    | 'home_away'
    | (string & {})
  /** The sportsbook's own ID of this outcome. */
  selection_id?: string
  /** A key for this outcome that is the same at every sportsbook. */
  canonical_key?: string
  /** The side this price is on when `selection_type` is a combined value. */
  team_side?: 'home' | 'away' | 'draw'
  /** Point spread or total. `null` or omitted on markets without a line. */
  line?: number | null
  odds_american: number
  odds_decimal: number
  /** Implied probability (0 to 1) of the price, vig included. */
  implied_probability: number
  /** Fair probability (0 to 1), without vig. */
  no_vig_probability?: number | null
  /** Fair decimal price, without vig. */
  fair_close_decimal?: number | null
  /** Fair closing probability (0 to 1), for closing-line value. */
  closing_probability?: number
  /** ISO 8601 time of the price that was captured. */
  source_updated_at: string
  /** Player name (player prop markets only). */
  player_name?: string
  /** Stat category (player prop markets only). */
  stat_category?: string
}

/** One sportsbook's closing line, in {@link ClosingSnapshot}. */
export interface ClosingBook {
  odds: ClosingOdd[]
  /** ISO 8601 time this closing line was captured. */
  captured_at: string
  /** Seconds before the start at capture, negative after it. */
  seconds_before_kickoff?: number
  capture_trigger:
    | 'transition'
    | 'kickoff'
    | 'disappearance'
    | 'evict'
    | 'backfill'
    | (string & {})
  /** Whether this is the sportsbook's final capture. */
  is_final: boolean
}

/** Closing lines by sportsbook ID. */
export type ClosingBooks = Record<string, ClosingBook>

/** On a tennis match that was given a new event ID: how the two IDs are linked. */
export interface ClosingContinuity {
  /** The ID you asked for. */
  requested_event_id: string
  /** The later ID of the same match. */
  target_event_id: string
  /** Every ID followed, from the requested one to the target. */
  path: string[]
  /** `true` when home and away are the other way round on the target. */
  swapped: boolean
  /** Whose closing lines `books` holds. */
  served_from: 'target' | 'requested' | (string & {})
  /** The requested ID's own closing lines, when `books` holds the target's. */
  original_close?: Omit<ClosingSnapshot, 'continuity'>
}

/** Closing lines of one event, returned by `odds.closing()`. */
export interface ClosingSnapshot {
  event_id: string
  sport?: string
  league?: string
  home_team?: string
  away_team?: string
  event_start_time?: string
  /** ISO 8601 time of the first capture. */
  captured_at?: string
  /** Empty while nothing has been captured. */
  books: ClosingBooks
  continuity?: ClosingContinuity
}

/** API key record returned by `GET /account/keys` (and the create/rotate
 * endpoints, which add a one-time-only `key` field on the new key). */
export interface APIKey {
  id: string
  /** Last-8-char-suffix mask of the key id (e.g. `"...FrolK3uD"`). */
  id_masked: string
  name: string | null
  tier: SubscriptionTier | (string & {})
  is_active: boolean
  created_at: string
  updated_at: string
}

/** Response from `POST /account/keys` — includes the plaintext `key`
 * value, which is shown only once. */
export interface CreatedAPIKey {
  id: string
  /** The full plaintext API key (e.g. `sk_live_xxx`). Only returned on
   * creation — the server cannot show it again. */
  key: string
  name: string | null
  tier: SubscriptionTier | (string & {})
}

/** Response from `POST /account/keys/{id}/rotate`. The new key value is
 * shown only once; the old key may either be revoked immediately or
 * expire after a grace period. */
export interface RotatedAPIKey {
  new_key: CreatedAPIKey
  old_key: {
    id: string
    revoked: boolean
    expires_at: string | null
  }
}

/** Response from `DELETE /account/keys/{id}`. */
export interface RevokedAPIKey {
  deleted: boolean
  key_id: string
  message: string
}

/** Account info of the key you use, returned by `account.me()`. */
export interface AccountInfo {
  key_id: string
  tier: SubscriptionTier | (string & {})
  rate_limit: {
    requests_per_minute: number
    /** Sportsbooks your plan can use; `999` means all. */
    max_books: number
  }
  /** What your plan includes, such as `odds`, `ev` or `arbitrage`. */
  features: string[]
  streaming: {
    /** Whether SSE and WebSocket streams are available. */
    enabled: boolean
    max_connections: number
  }
}

/** Usage of the key you use, returned by `account.usage()`. */
export interface AccountUsage {
  /** Requests in the current UTC day. */
  requests_today: number
  rate_limit: {
    /** Requests allowed per minute. */
    limit: number
    /** Requests left in the current minute. */
    remaining: number
    /** Unix time (seconds) when the minute ends. */
    reset: number
  }
  /** Streams open on this key. */
  active_streams: number
}

// =============================================================================
// Query Parameters
// =============================================================================

export interface OddsParams {
  sportsbook?: string | string[]
  /**
   * Filter by sport, e.g. `"baseball"`.
   */
  sport?: string | string[]
  league?: string | string[]
  /**
   * Filter by event id. Sent on the wire under the API's canonical
   * `event_id` key — the field keeps the shorter name for compatibility.
   */
  event?: string | string[]
  market?: string
  live?: boolean
  /** `true`: only each sportsbook's main line. Sent as `is_main_line`. */
  main?: boolean
  /**
   * Filter by season phase: `"Preseason"` or `"Regular Season"`
   * (case-insensitive; `regular_season` also works). Rows with an unknown
   * season type never match.
   */
  season_type?: SeasonType | (string & {})
  /** Rows per page, at most 200 (the API sends 50 when omitted). */
  limit?: number
  /** Rows to skip, at most 500 here: use `cursor` to go deeper. */
  offset?: number
  /** `pagination.next_cursor` of the page before. */
  cursor?: string
  /**
   * The format in which the API sends the price, American when omitted. Each
   * row has all three prices either way: the client works out the other two.
   */
  odds_format?: OddsFormat
}

/** Filters of `odds.best()`: at least one of `sport`, `league` or `event` is required. */
export type BestOddsParams = OddsParams &
  (
    | { sport: NonNullable<OddsParams['sport']> }
    | { league: NonNullable<OddsParams['league']> }
    | { event: NonNullable<OddsParams['event']> }
  )

/** The one event `odds.comparison()` compares. */
export interface OddsComparisonParams {
  /** Event ID, one only. Sent as `event_id`. */
  event: string
  market?: string | string[]
}

export interface EventsParams {
  sport?: string
  league?: string | string[]
  live?: boolean
  /**
   * Filter by season phase: `"Preseason"` or `"Regular Season"`
   * (case-insensitive; `regular_season` also works). Rows with an unknown
   * season type never match.
   */
  season_type?: SeasonType | (string & {})
  date?: string
  /** Rows per page, at most 200 (the API sends 50 when omitted). */
  limit?: number
  offset?: number
  /** `pagination.next_cursor` of the page before. */
  cursor?: string
}

export interface ArbitrageParams {
  sport?: string
  league?: string
  min_profit?: number
  live?: boolean
  /** Rows per page, at most 200 (the API sends 50 when omitted). */
  limit?: number
  offset?: number
  /**
   * The format in which the API sends the price, American when omitted. Each
   * row has all three prices either way: the client works out the other two.
   */
  odds_format?: OddsFormat
}

export interface EVParams {
  sport?: string
  league?: string
  /** How the margin is taken out of the sharp book's prices, `power` when omitted. */
  devig_method?: DevigMethod
  min_ev?: number
  sportsbook?: string
  live?: boolean
  /** Rows per page, at most 200 (the API sends 50 when omitted). */
  limit?: number
  offset?: number
  /** `pagination.next_cursor` of the page before. */
  cursor?: string
  /**
   * The format in which the API sends the price, American when omitted. Each
   * row has all three prices either way: the client works out the other two.
   */
  odds_format?: OddsFormat
}

export interface MiddlesParams {
  sport?: string
  league?: string
  sportsbook?: string | string[]
  market?: string
  min_size?: number
  live?: boolean
  sort?: 'quality' | 'ev' | 'probability' | 'middle_size'
  limit?: number
  offset?: number
  /**
   * The format in which the API sends the price, American when omitted. Each
   * row has all three prices either way: the client works out the other two.
   */
  odds_format?: OddsFormat
}

export interface ClosingParams {
  /** Restrict the response to a specific sportsbook (or list — CSV on the
   * wire). When omitted, every book that has a closing snapshot for the
   * event is returned. */
  sportsbook?: string | string[]
}

export interface StreamParams {
  sportsbook?: string | string[]
  league?: string | string[]
  /** Market type filter for the SSE streams (e.g. `'moneyline'` or `['moneyline', 'point_spread']`). */
  market?: string | string[]
  /** Season phase filter for the SSE streams. An unknown value is reported in the stream's `filter_warning` rather than failing the connection. */
  season_type?: SeasonType | (string & {})
  eventId?: string
  /**
   * The format in which the API sends the price, American when omitted. Each
   * row has all three prices either way: the client works out the other two.
   */
  odds_format?: OddsFormat
}

/** Options of the SSE streams that carry +EV rows: `opportunities()` and `all()`. */
export interface EVStreamParams extends StreamParams {
  /** How the margin is taken out of the sharp book's prices, `power` when omitted. */
  devig_method?: DevigMethod
}

/** Options of `stream.oddsWs()`. */
export interface WebSocketParams {
  /** What to receive, `odds` when omitted. */
  channels?: WebSocketChannel | WebSocketChannel[]
  sport?: string | string[]
  sportsbook?: string | string[]
  league?: string | string[]
  market?: string | string[]
  eventId?: string | string[]
  /** How the margin is taken out of the sharp book's prices, on the `ev` channel: `power` when omitted. */
  devig_method?: DevigMethod
  /** Minimum EV in percent, on the `ev` channel. */
  min_ev?: number
  /** Minimum profit in percent, on `arbitrage` and `middles`. */
  min_profit?: number
  /**
   * The format in which the API sends the price, American when omitted. Each
   * row has all three prices either way: the client works out the other two.
   */
  odds_format?: OddsFormat
}

// =============================================================================
// Prices
// =============================================================================

// The API sends the price of a row in one format: the one `odds_format` names,
// American by default from February 1, 2027. The two others are worked out from
// it, so a row always has the three prices its type names. They are rounded as
// the API rounds them: decimal to 3 places, probability to 4.

// A tie goes up, so -8000 is 1.013. `toFixed` takes it to 1.012, because 1.0125
// is a little less than that in memory.
const round = (value: number, places: number) =>
  Math.round(value * 10 ** places) / 10 ** places

const toAmerican = (decimal: number) =>
  Math.round(decimal >= 2 ? (decimal - 1) * 100 : -100 / (decimal - 1))

/**
 * The three prices of a row that carries exactly one of them. A price outside
 * its range (American 0, decimal 1, probability 0 or 1) is no price, and the
 * others are 0 then.
 */
function allPrices(
  row: Record<string, unknown>,
): [american: number, decimal: number, probability: number] | undefined {
  // `american`: a price of `odds.best()` under its own three names is complete.
  if ('american' in row) return undefined
  const {
    odds_american: american,
    odds_decimal: decimal,
    odds_probability: probability,
  } = row
  const sent = [american, decimal, probability].filter(
    (price) => typeof price === 'number',
  )
  if (sent.length !== 1) return undefined
  if (typeof american === 'number') {
    if (american === 0) return [0, 0, 0]
    const exact = 1 + (american > 0 ? american / 100 : -100 / american)
    return [american, round(exact, 3), round(1 / exact, 4)]
  }
  if (typeof decimal === 'number') {
    if (decimal <= 1) return [0, decimal, 0]
    return [toAmerican(decimal), decimal, round(1 / decimal, 4)]
  }
  const chance = probability as number
  if (chance <= 0 || chance >= 1) return [0, 0, chance]
  return [toAmerican(1 / chance), round(1 / chance, 3), chance]
}

/** Fills in the missing prices on every row of an answer or a stream message. */
function fillPrices<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  for (const item of Object.values(value)) fillPrices(item)
  const row = value as Record<string, unknown>
  const prices = allPrices(row)
  if (prices) {
    ;[row.odds_american, row.odds_decimal, row.odds_probability] = prices
  }
  return value
}

/**
 * A price of `odds.best()` under the names of {@link OddsValue}. With one price
 * per row the API calls it `odds_american` there too.
 */
function namePrice(price: Partial<OddsValue> & { [name: string]: unknown }) {
  if ('american' in price) return
  const { odds_american, odds_decimal, odds_probability } = price
  price.american = odds_american as number
  price.decimal = odds_decimal as number
  price.probability = odds_probability
  delete price.odds_american
  delete price.odds_decimal
}

// =============================================================================
// HTTP Client
// =============================================================================

/**
 * SDK version, and the `User-Agent` built from it.
 *
 * Node and other server runtimes send `User-Agent: sharpapi-ts/<version>`.
 * In a browser `User-Agent` is a forbidden header name, so `fetch` drops it.
 *
 * Keep in step with the `version` field of package.json.
 */
const SDK_VERSION = '0.8.1'
const SDK_USER_AGENT = `sharpapi-ts/${SDK_VERSION}`

const RETRY_STATUSES = new Set([502, 503, 504])
const RETRY_MAX_ATTEMPTS = 3
const RETRY_BASE_DELAY_MS = 500
const RETRY_MAX_DELAY_MS = 4000

function retryDelay(attempt: number): number {
  const ceiling = Math.min(
    RETRY_BASE_DELAY_MS * 2 ** (attempt - 1),
    RETRY_MAX_DELAY_MS,
  )
  return Math.random() * ceiling
}

class HttpClient {
  private _apiKey: string
  private baseUrl: string
  private timeout: number
  private authMethod: AuthMethod

  constructor(config: SharpAPIConfig) {
    this._apiKey = config.apiKey
    this.baseUrl = config.baseUrl || DEFAULT_CONFIG.baseUrl
    this.timeout = config.timeout || DEFAULT_CONFIG.timeout
    this.authMethod = config.authMethod || DEFAULT_CONFIG.authMethod
  }

  /** Exposed for StreamResource — SSE URL requires the key as a query param. */
  get apiKey(): string {
    return this._apiKey
  }

  private buildUrl(path: string, rawParams?: Record<string, unknown>): string {
    const url = new URL(path, this.baseUrl)
    // Every query key the SDK sends passes through here, which is why the
    // legacy-alias rewrite lives at this one point rather than at each
    // resource method. See canonicalFilterParams.
    const params = canonicalFilterParams(rawParams)

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            url.searchParams.set(key, value.join(','))
          } else {
            url.searchParams.set(key, String(value))
          }
        }
      })
    }

    return url.toString()
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    body?: unknown,
    params?: Record<string, unknown>,
  ): Promise<T> {
    const url = this.buildUrl(path, params)
    const authHeaders: Record<string, string> =
      this.authMethod === 'bearer'
        ? { Authorization: `Bearer ${this.apiKey}` }
        : { 'X-API-Key': this.apiKey }
    const init: RequestInit = {
      method,
      // Custom API-key headers and request bodies must never follow redirects.
      redirect: 'error',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
        'User-Agent': SDK_USER_AGENT,
      },
    }
    if (body !== undefined) init.body = JSON.stringify(body)

    let lastNetworkError: Error | undefined
    for (let attempt = 1; attempt <= RETRY_MAX_ATTEMPTS; attempt++) {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), this.timeout)
      let response: Response | undefined
      let networkError: Error | undefined

      try {
        response = await fetch(url, { ...init, signal: controller.signal })
      } catch (err) {
        networkError = err as Error
        if (networkError.name === 'AbortError') {
          clearTimeout(timeoutId)
          const error: Error & { code?: string } = new Error('Request timeout')
          error.code = 'timeout'
          throw error
        }
      } finally {
        clearTimeout(timeoutId)
      }

      const transient =
        networkError !== undefined ||
        (response !== undefined && RETRY_STATUSES.has(response.status))
      if (attempt < RETRY_MAX_ATTEMPTS && transient) {
        lastNetworkError = networkError
        await new Promise((resolve) => setTimeout(resolve, retryDelay(attempt)))
        continue
      }

      if (networkError) throw networkError
      if (!response) throw lastNetworkError ?? new Error('No response')

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as APIError
        const error: Error & { code?: string; status?: number } = new Error(
          errorData.error?.message || `HTTP ${response.status}`,
        )
        error.code = errorData.error?.code || 'unknown_error'
        error.status = response.status
        throw error
      }

      const payload = (await response.json()) as unknown

      // List endpoints can return explicit `"data": null` for empty results.
      // Returning that value to callers typed as an array caused data.map(...)
      // to throw a TypeError, including for seasonal filters with no matches.
      // Normalize this case consistently with the Python SDK.
      if (
        payload !== null &&
        typeof payload === 'object' &&
        'data' in payload &&
        (payload as { data: unknown }).data === null
      ) {
        ;(payload as { data: unknown }).data = []
      }

      return fillPrices(payload) as T
    }

    throw lastNetworkError ?? new Error('Max retries exceeded')
  }

  async get<T>(path: string, params?: Record<string, unknown>): Promise<T> {
    return this.request<T>('GET', path, undefined, params)
  }

  async post<T>(
    path: string,
    body?: unknown,
    params?: Record<string, unknown>,
  ): Promise<T> {
    return this.request<T>('POST', path, body, params)
  }

  async delete<T>(path: string, params?: Record<string, unknown>): Promise<T> {
    return this.request<T>('DELETE', path, undefined, params)
  }

  getStreamUrl(path: string, params?: Record<string, unknown>): string {
    const url = this.buildUrl(path, { ...params, api_key: this.apiKey })
    return url
  }
}

// =============================================================================
// SSE Stream Manager
// =============================================================================

/** A row as the SSE stream sends it, under its wire keys (snake_case). */
export interface StreamRow {
  id: string
  [field: string]: unknown
}

/**
 * An odds row on the SSE stream. In a `snapshot` chunk it is the full row.
 * In `odds:update` and `odds:locked` it is usually a compact delta: only `id`
 * and the fields that change (price, `line`, `is_live`, `is_active`,
 * `timestamp`, and on exchanges `volume`, `volume_24h`, `open_interest`,
 * `max_bet`). Merge it by `id` into the row the snapshot gave you, and never
 * read a static field (`sportsbook`, `home_team`, `market_type`, ...) off it.
 * A row whose `id` you do not hold yet arrives complete; store it as is.
 */
export interface StreamOddsRow extends StreamRow {
  odds_american?: number
  odds_decimal?: number
  odds_probability?: number
  line?: number | null
  is_live?: boolean
  /** `false`: the market is suspended and the price is frozen. */
  is_active?: boolean
  timestamp?: string
}

/** `connected`: sent first on every connection. */
export interface StreamConnected {
  stream_id: string
  channel: string
  filters?: Record<string, unknown>
  /** `true` on a reconnect that presented a `Last-Event-ID`. */
  reconnected?: boolean
  /** `true`: missed odds events are replayed and no snapshot follows. */
  resumed?: boolean
  replayed_count?: number
  fallback_reason?: string
  [field: string]: unknown
}

/**
 * `snapshot`: one chunk of the current data, sent after `connected`. Odds
 * chunks carry `odds`; opportunity chunks carry their rows under `ev`,
 * `arbitrage`, `middles` or `low_hold`. More chunks follow while `has_more`.
 */
export interface StreamSnapshotChunk {
  odds?: StreamOddsRow[]
  ev?: StreamRow[]
  arbitrage?: StreamRow[]
  middles?: StreamRow[]
  low_hold?: StreamRow[]
  count: number
  total: number
  offset: number
  has_more: boolean
}

/**
 * `snapshot:complete`: the snapshot is done and live events follow. On a
 * reconnect, `mode: 'full_resync'` means the snapshot just received replaces
 * all local state; `mode: 'resume'` means no snapshot was sent and your state
 * is continuous.
 */
export interface StreamSnapshotComplete {
  timestamp: string
  books?: string[]
  total_odds?: number
  mode?: 'full_resync' | 'resume'
  fallback_reason?: string
  replayed_count?: number
}

/** `odds:update` and `odds:locked`. */
export interface StreamOddsUpdate {
  /** Compact deltas: merge each into your local odds by `id`. */
  odds: StreamOddsRow[]
  count: number
  /** The sportsbook these rows belong to. */
  book: string
  /** `true` when more chunks of the same update follow. */
  partial?: boolean
  /** `true` on frames re-sent while a reconnect resumes. */
  replay?: boolean
}

/** `odds:removed`: odds a sportsbook took down. Delete these ids. */
export interface StreamOddsRemoved {
  ids: string[]
  count: number
  book: string
  replay?: boolean
}

/** `book:status`: a sportsbook stopped (`down`) or resumed (`up`) serving odds. */
export interface StreamBookStatus {
  type: 'book:status'
  book: string
  state: 'down' | 'up'
  since: string
}

/**
 * `ev:detected`, `arb:detected`, `middles:detected`, `low_hold:detected`:
 * new or updated opportunities. Upsert each by `id`.
 */
export interface StreamOpportunitiesDetected {
  opportunities: StreamRow[]
  count: number
  /** `ev`, `arbitrage`, `middles` or `low_hold`. */
  type: string
}

/** `ev:expired`, `arb:expired`, `middles:expired`, `low_hold:expired`. */
export interface StreamOpportunitiesExpired {
  /** Ids to remove. */
  expired: string[]
  count: number
  type: string
}

/**
 * `gamestate:snapshot`, `gamestate:update` and `gamestate:final`. Each
 * `gamestate:update` carries the full current live slate: replace local
 * gamestate with it rather than merging.
 */
export interface StreamGameState {
  data: Array<{ event_id: string; [field: string]: unknown }>
}

/** `heartbeat`: sent every 30 seconds. */
export interface StreamHeartbeat {
  timestamp: string
  seq?: number
  global_seq?: string
  /** Per sportsbook, when it last sent anything (epoch milliseconds). */
  book_updated_ms?: Record<string, number>
  [field: string]: unknown
}

/**
 * `displaced`: a newer connection on the same API key took the stream slot.
 * The stream stops and does not reconnect, so the two sessions do not keep
 * displacing each other.
 */
export interface StreamDisplaced {
  code: string
  message: string
  reconnect: boolean
  hint?: string
  docs?: string
}

/**
 * `error`. A frame the server sends has its `code` and `message`; a dropped
 * connection has only `message: 'Connection error'`, and the stream then
 * reconnects.
 */
export interface StreamError {
  code?: string
  message: string
}

/** Payload of each SSE event, by the event's name on the wire. */
export interface StreamEventPayloads {
  connected: StreamConnected
  snapshot: StreamSnapshotChunk
  'snapshot:complete': StreamSnapshotComplete
  'odds:update': StreamOddsUpdate
  'odds:locked': StreamOddsUpdate
  'odds:removed': StreamOddsRemoved
  'book:status': StreamBookStatus
  'ev:detected': StreamOpportunitiesDetected
  'ev:expired': StreamOpportunitiesExpired
  'arb:detected': StreamOpportunitiesDetected
  'arb:expired': StreamOpportunitiesExpired
  'middles:detected': StreamOpportunitiesDetected
  'middles:expired': StreamOpportunitiesExpired
  'low_hold:detected': StreamOpportunitiesDetected
  'low_hold:expired': StreamOpportunitiesExpired
  'gamestate:snapshot': StreamGameState
  'gamestate:update': StreamGameState
  'gamestate:final': StreamGameState
  /** A filter value the server dropped (for example an unknown `season_type`). */
  filter_warning: Record<string, unknown>
  /** Deltas were skipped while the client read too slowly: refetch or reconnect. */
  resync_required: { reason: string; message: string }
  displaced: StreamDisplaced
  heartbeat: StreamHeartbeat
  error: StreamError
}

/**
 * The SSE stream's event names, exactly as the server sends them on the
 * `event:` line. Before 0.6.0 this was `'initial' | 'update' | 'heartbeat' |
 * 'error'`; the server never sent `initial` or `update`, so handlers on those
 * names were never called. Use `snapshot` and `odds:update` instead.
 */
export type StreamEventType = keyof StreamEventPayloads

// Every name above, registered on each connection. `error` is handled through
// `onerror`, which also receives the connection's own error events.
const STREAM_EVENT_NAMES: readonly Exclude<StreamEventType, 'error'>[] = [
  'connected',
  'snapshot',
  'snapshot:complete',
  'odds:update',
  'odds:locked',
  'odds:removed',
  'book:status',
  'ev:detected',
  'ev:expired',
  'arb:detected',
  'arb:expired',
  'middles:detected',
  'middles:expired',
  'low_hold:detected',
  'low_hold:expired',
  'gamestate:snapshot',
  'gamestate:update',
  'gamestate:final',
  'filter_warning',
  'resync_required',
  'displaced',
  'heartbeat',
]

export interface StreamEvent<T = unknown> {
  type: StreamEventType
  data: T
  /** The payload's own `timestamp` when it has one, else the time received. */
  timestamp: string
}

export type StreamEventHandler<T> = (event: StreamEvent<T>) => void

/**
 * An SSE stream. Handlers are typed by event name, so the type parameter is
 * not used; it is kept so that existing `StreamManager<...>` annotations
 * still compile.
 */
export class StreamManager<_T = unknown> {
  private url: string
  private eventSource: EventSource | null = null
  private handlers: Map<StreamEventType, Set<StreamEventHandler<unknown>>> =
    new Map()
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null

  constructor(url: string) {
    this.url = url
  }

  on<E extends StreamEventType>(
    event: E,
    handler: StreamEventHandler<StreamEventPayloads[E]>,
  ): this {
    let handlers = this.handlers.get(event)
    if (!handlers) {
      handlers = new Set()
      this.handlers.set(event, handlers)
    }
    handlers.add(handler as StreamEventHandler<unknown>)
    return this
  }

  off<E extends StreamEventType>(
    event: E,
    handler: StreamEventHandler<StreamEventPayloads[E]>,
  ): this {
    this.handlers.get(event)?.delete(handler as StreamEventHandler<unknown>)
    return this
  }

  private emit(event: StreamEventType, data: unknown): void {
    const handlers = this.handlers.get(event)
    if (handlers) {
      const stamp = (data as { timestamp?: unknown } | null)?.timestamp
      const streamEvent: StreamEvent<unknown> = {
        type: event,
        data,
        timestamp: typeof stamp === 'string' ? stamp : new Date().toISOString(),
      }
      handlers.forEach((handler) => {
        handler(streamEvent)
      })
    }
  }

  // Parses one named frame and hands it to that name's handlers.
  private dispatch(name: StreamEventType, raw: string): unknown {
    let data: unknown
    try {
      data = fillPrices(JSON.parse(raw))
    } catch (err) {
      console.error(`[SharpAPI] Failed to parse SSE ${name} event:`, err)
      return undefined
    }
    this.emit(name, data)
    return data
  }

  connect(): this {
    if (typeof EventSource === 'undefined') {
      console.error('[SharpAPI] EventSource not available in this environment')
      return this
    }

    if (this.eventSource) {
      this.disconnect()
    }

    this.eventSource = new EventSource(this.url)

    this.eventSource.onopen = () => {
      this.reconnectAttempts = 0
    }

    // The server names every event, and EventSource hands a named event only
    // to listeners for that name: `onmessage` never sees them.
    for (const name of STREAM_EVENT_NAMES) {
      this.eventSource.addEventListener(name, (event) => {
        const data = this.dispatch(name, (event as MessageEvent).data)
        if (
          name === 'displaced' &&
          (data as StreamDisplaced)?.reconnect === false
        ) {
          // Reconnecting would take the slot back from the newer session,
          // which would then take it back again.
          this.disconnect()
        }
      })
    }

    // `onerror` gets both an `event: error` frame from the server (with data;
    // the connection stays open) and a dropped connection (no data).
    this.eventSource.onerror = (event) => {
      const raw = (event as MessageEvent).data
      if (typeof raw === 'string') {
        this.dispatch('error', raw)
        return
      }
      this.emit('error', { message: 'Connection error' })
      this.scheduleReconnect()
    }

    return this
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[SharpAPI] Max reconnection attempts reached')
      return
    }

    const delay = this.reconnectDelay * 2 ** this.reconnectAttempts
    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++
      this.connect()
    }, delay)
  }

  disconnect(): this {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
    }

    return this
  }

  get connected(): boolean {
    return this.eventSource?.readyState === 1 // EventSource.OPEN
  }
}

// =============================================================================
// WebSocket Stream Manager
// =============================================================================

/**
 * What a WebSocket stream can carry. `all` is every channel of your plan
 * except `low_hold`, which you name yourself.
 */
export type WebSocketChannel =
  | 'odds'
  | 'ev'
  | 'arbitrage'
  | 'middles'
  | 'low_hold'
  | 'gamestate'
  | 'all'
  | (string & {})

/**
 * An odds row in an update. A changed row carries only `id`, `event_id` and the
 * fields that can change, such as the price, `line`, `is_live` and `is_active`:
 * merge it into the row you hold under the same `id`. `null` in an optional
 * field means that it has no value any more. A new row is complete.
 */
export type OddsChange = Pick<NormalizedOdds, 'id'> & {
  [K in keyof NormalizedOdds]?:
    | NormalizedOdds[K]
    | (undefined extends NormalizedOdds[K] ? null : never)
}

/** Rows of the odds channel: one sportsbook's new or changed prices. */
export interface WebSocketOddsUpdate {
  data: OddsChange[]
  /** The sportsbook these rows belong to. */
  source: string
  count: number
}

/** New opportunities, or new versions of ones you hold: store them by `id`. */
export interface WebSocketDetected<T> {
  data: T[]
}

/** Opportunities that are gone. */
export interface WebSocketExpired {
  /** IDs to delete. */
  expired: string[]
}

/** Live scores, see {@link GameState}. */
export interface WebSocketGameState {
  data: Array<GameState & { event_id: string }>
}

/** What each WebSocket message carries besides its `type`. */
export interface WebSocketPayloads {
  /** Sent first on every connection. */
  connected: {
    message?: string
    stream_id: string
    tier: string
    /** What your plan includes. */
    features: Record<string, boolean>
    /** The channels this connection receives. */
    channels: string[]
    books?: { max: number; allowed: string[] | null }
    streams?: { max: number; active: number }
  }
  subscribed: { channel: string; filters?: Record<string, unknown> }
  unsubscribed: { channel: string }
  /** Answer to `updateFilters()`: the filters now in force. */
  filters_updated: { filters: Record<string, unknown> }
  /** The odds you start with, in parts: one or more per sportsbook. */
  initial: { book: string; data: NormalizedOdds[] }
  /**
   * All `initial` parts are sent. With `mode: 'full_resync'`, for example after
   * `updateFilters()`, they replace every row you hold.
   */
  'snapshot:complete': {
    books?: string[]
    total_odds?: number
    mode?: 'full_resync' | 'resume'
    fallback_reason?: string
  }
  /** The opportunities you start with, one channel per message. */
  opportunities_snapshot: {
    data: {
      ev?: EVOpportunity[]
      arbitrage?: ArbitrageOpportunity[]
      middles?: MiddleOpportunity[]
      low_hold?: LowHoldOpportunity[]
    }
  }
  'odds:update': WebSocketOddsUpdate
  /** Suspended markets. The same rows also arrive in `odds:update`. */
  'odds:locked': WebSocketOddsUpdate
  /** Prices a sportsbook took down: delete these IDs. */
  'odds:removed': { source: string; ids: string[] }
  /** A sportsbook stopped (`down`) or resumed (`up`) sending odds. */
  'book:status': { book: string; state: 'down' | 'up'; since: string }
  'ev:detected': WebSocketDetected<EVOpportunity>
  'ev:expired': WebSocketExpired
  'arb:detected': WebSocketDetected<ArbitrageOpportunity>
  'arb:expired': WebSocketExpired
  'middles:detected': WebSocketDetected<MiddleOpportunity>
  'middles:expired': WebSocketExpired
  'low_hold:detected': WebSocketDetected<LowHoldOpportunity>
  'low_hold:expired': WebSocketExpired
  'gamestate:snapshot': WebSocketGameState
  'gamestate:update': WebSocketGameState
  'gamestate:final': WebSocketGameState
  /** Events that left the live feed: delete these event IDs. */
  'gamestate:removed': { ids: string[] }
  /** You read too slowly and missed updates: reconnect. */
  resync_required: { reason?: string; message?: string }
  heartbeat: { timestamp: string }
  pong: { timestamp?: string }
  /** From this SDK, not the server: it reconnects after a server update. */
  reconnecting: { code: number; message: string }
  /** A refused message, or a lost connection (then `code` is the SDK's own). */
  error: { code: WSErrorCode | (string & {}); message: string }
}

/** The WebSocket message types, exactly as the server sends them. */
export type WebSocketEventType = keyof WebSocketPayloads

/** A WebSocket message: its `type` and what that type carries. */
export type WebSocketMessage<
  E extends WebSocketEventType = WebSocketEventType,
> = { [K in E]: { type: K; timestamp?: string } & WebSocketPayloads[K] }[E]

export type WebSocketEventHandler<
  E extends WebSocketEventType = WebSocketEventType,
> = (message: WebSocketMessage<E>) => void

/**
 * WebSocket close code 1012, "Service Restart" (RFC 6455 7.4.1). SharpAPI
 * closes with it when a deploy updates the server; the stream emits
 * `reconnecting` for it, not `error`, and reconnects. Until it is connected
 * again it keeps retrying, with no attempt limit.
 */
const SERVICE_RESTART_CLOSE = 1012

/** The longest wait between two reconnect attempts. */
const MAX_RECONNECT_DELAY_MS = 30_000

export interface WebSocketFilters {
  sports?: string[]
  sportsbooks?: string[]
  leagues?: string[]
  markets?: string[]
  eventIds?: string[]
  /** How the margin is taken out of the sharp book's prices, on the `ev` channel: `power` when omitted. */
  devig_method?: DevigMethod
  /** Minimum EV in percent, on the `ev` channel. */
  min_ev?: number
  /** Minimum profit in percent, on `arbitrage` and `middles`. */
  min_profit?: number
}

/**
 * WebSocket Stream Manager for real-time odds updates
 *
 * Supports bidirectional communication over a persistent WebSocket connection.
 * Handlers are typed by message type, so the type parameter is not used; it is
 * kept so that existing `WebSocketStreamManager<...>` annotations still compile.
 *
 * @example
 * ```typescript
 * const stream = api.stream.oddsWs({ sportsbook: ['draftkings'] })
 * stream.on('initial', ({ data }) => store(data))
 * stream.on('odds:update', ({ data }) => merge(data))
 * stream.on('odds:removed', ({ ids }) => remove(ids))
 * stream.connect()
 * ```
 */
export class WebSocketStreamManager<_T = unknown> {
  private url: string
  private ws: WebSocket | null = null
  private handlers: Map<WebSocketEventType, Set<WebSocketEventHandler>> =
    new Map()
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  // True from a 1012 close until the stream is connected again: while the
  // server is updating, failed attempts are expected and don't count.
  private serverUpdating = false
  private filters: WebSocketFilters
  private channels: WebSocketChannel[]
  private pingInterval: ReturnType<typeof setInterval> | null = null

  constructor(
    url: string,
    filters: WebSocketFilters = {},
    channels: WebSocketChannel[] = [],
  ) {
    this.url = url
    this.filters = filters
    this.channels = channels
  }

  /**
   * Register a handler for a specific event type
   */
  on<E extends WebSocketEventType>(
    event: E,
    handler: WebSocketEventHandler<E>,
  ): this {
    let handlers = this.handlers.get(event)
    if (!handlers) {
      handlers = new Set()
      this.handlers.set(event, handlers)
    }
    handlers.add(handler as WebSocketEventHandler)
    return this
  }

  /**
   * Remove a handler for a specific event type
   */
  off<E extends WebSocketEventType>(
    event: E,
    handler: WebSocketEventHandler<E>,
  ): this {
    this.handlers.get(event)?.delete(handler as WebSocketEventHandler)
    return this
  }

  // The server reads channels and filters from the address. They hold from the
  // first message on, and again after every reconnect.
  private address(): string {
    const filters = this.filters
    const query = {
      channels: this.channels,
      sport: filters.sports,
      sportsbook: filters.sportsbooks,
      league: filters.leagues,
      market: filters.markets,
      event_id: filters.eventIds,
      devig_method: filters.devig_method,
      min_ev: filters.min_ev,
      min_profit: filters.min_profit,
    }
    const url = new URL(this.url)
    for (const [key, value] of Object.entries(query)) {
      const text = String(value ?? '')
      if (text) url.searchParams.set(key, text)
    }
    return url.toString()
  }

  private emit(message: WebSocketMessage): void {
    const handlers = this.handlers.get(message.type)
    if (handlers) {
      handlers.forEach((handler) => {
        handler(message)
      })
    }
  }

  /**
   * Connect to the WebSocket server
   */
  connect(): this {
    if (typeof WebSocket === 'undefined') {
      console.error('[SharpAPI] WebSocket not available in this environment')
      return this
    }

    if (this.ws) {
      this.teardown()
    }

    this.ws = new WebSocket(this.address())

    this.ws.onopen = () => {
      this.reconnectAttempts = 0
      this.serverUpdating = false

      // Start ping interval to keep connection alive
      this.pingInterval = setInterval(() => {
        this.send({ type: 'ping' })
      }, 25000) // Ping every 25s (server timeout is 30s)
    }

    this.ws.onmessage = (event) => {
      try {
        const message = fillPrices(JSON.parse(event.data)) as WebSocketMessage
        this.emit(message)
      } catch (err) {
        console.error('[SharpAPI] Failed to parse WebSocket message:', err)
      }
    }

    this.ws.onclose = (event) => {
      this.cleanup()

      if (event.code === 1000) return // Normal close

      // Don't reconnect on permanent failures (auth, access, rate limit)
      const NON_RETRIABLE = [4001, 4003, 4029]

      if (event.code === SERVICE_RESTART_CLOSE) {
        // The server is being updated (a deploy). This is routine, not a
        // failure: say so with `reconnecting` and reconnect, without an
        // `error` that would land in the caller's error handling and logs.
        this.serverUpdating = true
        this.emit({
          type: 'reconnecting',
          code: event.code,
          message: event.reason || 'Server updating',
        })
        this.scheduleReconnect()
        return
      }

      if (this.serverUpdating && !NON_RETRIABLE.includes(event.code)) {
        // An attempt made while the server is still updating was refused.
        // Expected: keep saying `reconnecting` and keep trying.
        this.emit({
          type: 'reconnecting',
          code: event.code,
          message: 'Server updating',
        })
        this.scheduleReconnect()
        return
      }
      this.serverUpdating = false

      // Emit error with server-provided reason if available
      this.emit({
        type: 'error',
        code: event.code >= 4000 ? `ws_${event.code}` : 'disconnected',
        message: event.reason || 'Connection closed',
      })

      if (!NON_RETRIABLE.includes(event.code)) {
        this.scheduleReconnect()
      }
    }

    this.ws.onerror = () => {
      // A refused attempt while the server is updating is reported by onclose
      // as `reconnecting`; don't also raise an error for it.
      if (this.serverUpdating) return
      this.emit({
        type: 'error',
        code: 'connection_error',
        message: 'WebSocket error',
      })
    }

    return this
  }

  private cleanup(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval)
      this.pingInterval = null
    }
  }

  private scheduleReconnect(): void {
    if (
      !this.serverUpdating &&
      this.reconnectAttempts >= this.maxReconnectAttempts
    ) {
      console.error('[SharpAPI] Max WebSocket reconnection attempts reached')
      this.emit({
        type: 'error',
        code: 'max_retries',
        message: 'Max reconnection attempts reached',
      })
      return
    }

    const delay = Math.min(
      this.reconnectDelay * 2 ** this.reconnectAttempts,
      MAX_RECONNECT_DELAY_MS,
    )
    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++
      this.connect()
    }, delay)
  }

  /**
   * Send a message to the server
   */
  send(message: object): void {
    if (this.ws && this.ws.readyState === 1) {
      // WebSocket.OPEN
      this.ws.send(JSON.stringify(message))
    }
  }

  /**
   * Replace the filters without reconnecting. The server answers with
   * `filters_updated`. On the odds channel a new snapshot follows (`initial`,
   * then `snapshot:complete` with `mode: 'full_resync'`) that replaces the rows
   * you hold, and the server takes one change per 10 seconds: a sooner one gets
   * an `error` with code `resync_rate_limited`.
   */
  updateFilters(filters: WebSocketFilters): void {
    this.filters = filters
    this.send({ type: 'filter', filters })
  }

  /**
   * Disconnect from the WebSocket server
   */
  disconnect(): this {
    this.teardown()
    this.serverUpdating = false
    return this
  }

  // Close the socket and stop the timers, but keep the reconnect state:
  // connect() uses this to replace the socket during a retry.
  private teardown(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    this.cleanup()

    if (this.ws) {
      this.ws.close(1000) // Normal closure
      this.ws = null
    }
  }

  /**
   * Check if connected
   */
  get connected(): boolean {
    return this.ws?.readyState === 1 // WebSocket.OPEN
  }
}

// =============================================================================
// API Resource Classes
// =============================================================================

// The API lists sports, leagues and sportsbooks, but has no address for a
// single one, so `get(id)` picks the row out of the list.
function pick<T extends { id: string }>(
  list: APIResponse<T[]>,
  what: string,
  id: string,
): APIResponse<T> {
  const data = list.data.find((row) => row.id === id.toLowerCase())
  if (data) return { data, updated_at: list.updated_at }
  const error: Error & { code?: string; status?: number } = new Error(
    `Unknown ${what}: ${id}`,
  )
  error.code = 'not_found'
  error.status = 404
  throw error
}

class SportsResource {
  constructor(private http: HttpClient) {}

  /** List all sports */
  async list(): Promise<APIResponse<Sport[]>> {
    return this.http.get('/api/v1/sports')
  }

  /** Get a specific sport, out of the list. */
  async get(sportId: string): Promise<APIResponse<Sport>> {
    return pick(await this.list(), 'sport', sportId)
  }
}

class LeaguesResource {
  constructor(private http: HttpClient) {}

  /** List all leagues */
  async list(params?: { sport?: string }): Promise<APIResponse<League[]>> {
    return this.http.get('/api/v1/leagues', params)
  }

  /** Get a specific league, out of the list. */
  async get(leagueId: string): Promise<APIResponse<League>> {
    return pick(await this.list(), 'league', leagueId)
  }
}

class SportsbooksResource {
  constructor(private http: HttpClient) {}

  /** List all sportsbooks */
  async list(): Promise<APIResponse<Sportsbook[]>> {
    return this.http.get('/api/v1/sportsbooks')
  }

  /** Get a specific sportsbook, out of the list. */
  async get(bookId: string): Promise<APIResponse<Sportsbook>> {
    return pick(await this.list(), 'sportsbook', bookId)
  }
}

class EventsResource {
  constructor(private http: HttpClient) {}

  /** List events */
  async list(params?: EventsParams): Promise<APIResponse<Event[]>> {
    return this.http.get('/api/v1/events', params as Record<string, unknown>)
  }

  /** Get a specific event */
  async get(eventId: string): Promise<APIResponse<EventDetail>> {
    return this.http.get(`/api/v1/events/${eventId}`)
  }

  /** Get markets for an event */
  async markets(eventId: string): Promise<APIResponse<Market[]>> {
    return this.http.get(`/api/v1/events/${eventId}/markets`)
  }
}

/**
 * The SDK's short filter names, and the name the API reads for each one.
 *
 * `event` and `live` are legacy spellings: the server answers them with
 * `Deprecation: true` and a `Warning: 299` header, and may remove them in a
 * future API version. `main` is only ours: the API refuses it on some endpoints
 * and ignores it on others. So this SDK sends the canonical names.
 *
 * `buildUrl` copies the params object straight into the query string, so the
 * field name on `OddsParams` / `EventsParams` / `MiddlesParams` *is* the wire
 * key; without this map every SDK caller would send the deprecated spelling.
 *
 * The public field names do not change. `event` stays `event`, `live` stays
 * `live`: renaming them would break every existing caller, for no gain the
 * wire key does not already deliver.
 */
const LEGACY_FILTER_ALIASES: Readonly<Record<string, string>> = {
  event: 'event_id',
  live: 'is_live',
  main: 'is_main_line',
}

/**
 * Rewrite any legacy filter spelling in a params object to its canonical name.
 *
 * Applied inside `buildUrl`, which is the single point every query key passes
 * through — so a resource method added later is covered without touching it,
 * and no call site can be missed.
 *
 * An explicitly supplied canonical key WINS over the alias, matching the
 * server's own canonical-over-alias precedence. Passing both is the one case
 * where this changes an observable outcome, and it resolves the same way the
 * server would have.
 */
function canonicalFilterParams(
  params?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!params) return params
  let rewritten: Record<string, unknown> | undefined
  for (const [alias, canonical] of Object.entries(LEGACY_FILTER_ALIASES)) {
    if (!(alias in params)) continue
    // Copy lazily: an object with no alias in it is returned untouched, so the
    // common path allocates nothing.
    rewritten ??= { ...params }
    // `undefined` is dropped by buildUrl, so an explicitly-undefined alias
    // must not resurrect as an explicitly-undefined canonical key — it is
    // simply removed, exactly as buildUrl would have ignored it.
    const value = rewritten[alias]
    delete rewritten[alias]
    if (value !== undefined && !(canonical in params)) {
      rewritten[canonical] = value
    }
  }
  return rewritten ?? params
}

class OddsResource {
  constructor(private http: HttpClient) {}

  /**
   * Get odds snapshot.
   *
   * Results are ordered by event_start_time ascending, so page 1 is the
   * earliest-starting events, not a sample of all books. A book whose events
   * start later in the day is legitimately absent from page 1 and appears on a
   * later page. Filter by sportsbook, league, or event_id to get coverage
   * instead of a time window.
   */
  async get(params?: OddsParams): Promise<APIResponse<NormalizedOdds[]>> {
    return this.http.get(
      '/api/v1/odds',
      params as Record<string, unknown> | undefined,
    )
  }

  /**
   * Get the best price per outcome across books. At least one of `sport`,
   * `league` or `event` is required.
   */
  async best(params: BestOddsParams): Promise<APIResponse<BestOdds[]>> {
    const answer = await this.http.get<APIResponse<BestOdds[]>>(
      '/api/v1/odds/best',
      { ...params },
    )
    for (const row of answer.data) {
      const books = (row.all_books ?? []).map((book) => book.odds)
      for (const price of [row.best_odds, row.consensus_odds, ...books]) {
        if (price) namePrice(price as Partial<OddsValue>)
      }
    }
    return answer
  }

  /** Compare every sportsbook's prices on one event, one row per outcome. */
  async comparison(
    params: OddsComparisonParams,
  ): Promise<APIResponse<OddsComparisonRow[]>> {
    return this.http.get('/api/v1/odds/comparison', { ...params })
  }

  /**
   * Batch get odds for multiple events. Rows are grouped by event:
   * `res.data.events[i].odds` holds the rows. An id without odds, or one the
   * API does not know, is left out of `events`.
   */
  async batch(
    eventIds: string[],
    filters?: OddsBatchFilters,
  ): Promise<OddsBatchResponse> {
    return this.http.post('/api/v1/odds/batch', {
      event_ids: eventIds,
      ...filters,
    })
  }

  /**
   * Get the closing-line snapshot for a single event.
   *
   * Returns the per-book odds captured at event kickoff (the moment the
   * sharp market locked). Used for line-shopping post-mortems and CLV
   * (closing-line value) calculations.
   *
   * When no closing snapshot has been captured yet, `data.books` is an
   * empty object.
   *
   * @param eventId — canonical event id (e.g. `"evt_..."`).
   * @param options — optional `sportsbook` filter (CSV on the wire).
   *
   * @example
   * ```typescript
   * const { data } = await api.odds.closing('evt_123')
   * for (const [book, close] of Object.entries(data.books)) {
   *   console.log(book, close.captured_at, close.odds.length, 'prices')
   * }
   * ```
   */
  async closing(
    eventId: string,
    options?: ClosingParams,
  ): Promise<APIResponse<ClosingSnapshot>> {
    return this.http.get('/api/v1/odds/closing', {
      event_id: eventId,
      ...(options ?? {}),
    } as Record<string, unknown>)
  }
}

class ArbitrageResource {
  constructor(private http: HttpClient) {}

  /** Get arbitrage opportunities */
  async get(
    params?: ArbitrageParams,
  ): Promise<APIResponse<ArbitrageOpportunity[]>> {
    return this.http.get(
      '/api/v1/opportunities/arbitrage',
      params as Record<string, unknown>,
    )
  }
}

class EVResource {
  constructor(private http: HttpClient) {}

  /** Get +EV opportunities */
  async get(params?: EVParams): Promise<APIResponse<EVOpportunity[]>> {
    return this.http.get(
      '/api/v1/opportunities/ev',
      params as Record<string, unknown>,
    )
  }
}

class MiddlesResource {
  constructor(private http: HttpClient) {}

  /** Get middle opportunities */
  async get(params?: MiddlesParams): Promise<APIResponse<MiddleOpportunity[]>> {
    return this.http.get(
      '/api/v1/opportunities/middles',
      params as Record<string, unknown>,
    )
  }
}

/**
 * Live game state — scores, period, clock — merged across sportsbooks.
 *
 * Requires the Game State add-on or Enterprise tier.
 *
 * Pair with EV / arbitrage / low-hold rows: those endpoints no longer
 * carry `game_state` themselves — look up the row's `event_id` here.
 *
 * @example
 * ```typescript
 * const arbs = await api.arbitrage.get({ live: true })
 * const { data: state } = await api.gamestate.get()
 * for (const arb of arbs.data) {
 *   const gs = state[arb.sport]?.[arb.event_id]
 *   console.log(arb.event_name, gs?.game_period, gs?.game_clock)
 * }
 * ```
 */
class GameStateResource {
  constructor(private http: HttpClient) {}

  /**
   * Fetch the current game state.
   *
   * @param sport — limit to a single sport (e.g. `"basketball"`).
   *   Omit to fetch every sport in one call.
   *
   * Response `data` is `{ sport: { event_id: GameState } }`. When `sport`
   * is provided, the outer map contains only that one key.
   */
  async get(sport?: string): Promise<APIResponse<GameStateMap>> {
    const path = sport
      ? `/api/v1/gamestate/${encodeURIComponent(sport)}`
      : '/api/v1/gamestate'
    return this.http.get(path)
  }
}

class AccountResource {
  constructor(private http: HttpClient) {}

  /** Get account info */
  async me(): Promise<APIResponse<AccountInfo>> {
    return this.http.get('/api/v1/account')
  }

  /** Get usage stats */
  async usage(): Promise<APIResponse<AccountUsage>> {
    return this.http.get('/api/v1/account/usage')
  }
}

/** CRUD for the caller's API keys, backed by `/api/v1/account/keys`.
 *
 * Returned key records use snake_case field names to match the wire
 * format ({@link APIKey}). The plaintext key value is only ever returned
 * by {@link KeysResource.create} and {@link KeysResource.rotate} — the
 * server cannot show it again. */
class KeysResource {
  constructor(private http: HttpClient) {}

  /** List every API key on the caller's account. */
  async list(): Promise<
    APIResponse<APIKey[]> & { meta?: { count?: number; max_keys?: number } }
  > {
    return this.http.get('/api/v1/account/keys')
  }

  /** Create a new API key. The plaintext `key` value in the response is
   * shown only once — the caller must store it securely. */
  async create(name: string): Promise<APIResponse<CreatedAPIKey>> {
    return this.http.post('/api/v1/account/keys', { name })
  }

  /** Revoke an API key by id. The caller cannot revoke the key they are
   * currently authenticating with. */
  async revoke(keyId: string): Promise<APIResponse<RevokedAPIKey>> {
    return this.http.delete(`/api/v1/account/keys/${encodeURIComponent(keyId)}`)
  }

  /** Rotate an API key — atomically issues a replacement and revokes the
   * original. The new plaintext `key` is shown only once. */
  async rotate(keyId: string): Promise<APIResponse<RotatedAPIKey>> {
    return this.http.post(
      `/api/v1/account/keys/${encodeURIComponent(keyId)}/rotate`,
    )
  }
}

class StreamResource {
  private apiKey: string

  constructor(private http: HttpClient) {
    this.apiKey = http.apiKey
  }

  // The server reads the channel from `channel` and the event filter from
  // `event_id`. It ignores `type` and `eventId`, so a stream sent with those
  // got the default `opportunities` channel, unfiltered.
  private sseUrl(channel: string, params?: EVStreamParams): string {
    const { eventId, ...filters } = params ?? {}
    return this.http.getStreamUrl('/api/v1/stream', {
      ...filters,
      channel,
      event_id: eventId,
    } as Record<string, unknown>)
  }

  /**
   * Create odds stream (SSE): `snapshot` chunks, `snapshot:complete`, then
   * `odds:update` (compact deltas, merge by `id`), `odds:locked`,
   * `odds:removed`, `book:status` and `heartbeat`.
   */
  odds(params?: StreamParams): StreamManager {
    return new StreamManager(this.sseUrl('odds', params))
  }

  /**
   * Create opportunities stream (SSE): `snapshot` chunks, then
   * `ev:`/`arb:`/`middles:`/`low_hold:` `detected` and `expired` events.
   */
  opportunities(params?: EVStreamParams): StreamManager {
    return new StreamManager(this.sseUrl('opportunities', params))
  }

  /** Create unified stream (odds + opportunities) - SSE */
  all(params?: EVStreamParams): StreamManager {
    return new StreamManager(this.sseUrl('all', params))
  }

  /** Create single event stream (SSE): the odds stream for one event. */
  event(eventId: string, params?: StreamParams): StreamManager {
    return new StreamManager(this.sseUrl('odds', { ...params, eventId }))
  }

  /**
   * Stream live game state updates — scores, period, clock — merged
   * across sportsbooks (SSE).
   *
   * Emits `gamestate:snapshot` on connect, then `gamestate:update` (the
   * full current slate each time: replace, don't merge) and
   * `gamestate:final` when an event finishes. Requires the Game State
   * add-on or Enterprise tier.
   */
  gamestate(): StreamManager {
    const url = this.http.getStreamUrl('/api/v1/stream/gamestate', {})
    return new StreamManager(url)
  }

  /**
   * Create a bidirectional WebSocket stream
   *
   * Connects to wss://ws.sharpapi.io for real-time updates: odds, or the
   * `channels` you name.
   *
   * @example
   * ```typescript
   * const stream = api.stream.oddsWs({ sportsbook: ['draftkings', 'fanduel'] })
   * stream.on('connected', ({ message, tier }) => console.log(message, tier))
   * stream.on('initial', ({ data }) => store(data))
   * stream.on('odds:update', ({ data }) => merge(data)) // by `id`, see OddsChange
   * stream.on('odds:removed', ({ ids }) => remove(ids))
   * stream.on('reconnecting', ({ message }) => console.info(message)) // server update
   * stream.on('error', ({ message }) => console.error(message))
   * stream.connect()
   *
   * const edges = api.stream.oddsWs({ channels: ['ev', 'arbitrage'], min_ev: 3 })
   * edges.on('ev:detected', ({ data }) => console.log(data[0].ev_percentage))
   * ```
   */
  oddsWs(params: WebSocketParams = {}): WebSocketStreamManager {
    const list = <T extends string>(value?: T | T[]) =>
      typeof value === 'string' ? [value] : value
    const url = new URL('wss://ws.sharpapi.io')
    url.searchParams.set('api_key', this.apiKey)
    if (params.odds_format) {
      url.searchParams.set('odds_format', params.odds_format)
    }
    return new WebSocketStreamManager(
      url.toString(),
      {
        sports: list(params.sport),
        sportsbooks: list(params.sportsbook),
        leagues: list(params.league),
        markets: list(params.market),
        eventIds: list(params.eventId),
        devig_method: params.devig_method,
        min_ev: params.min_ev,
        min_profit: params.min_profit,
      },
      list(params.channels) ?? ['odds'],
    )
  }
}

// =============================================================================
// Main Client Class
// =============================================================================

/**
 * SharpAPI Client
 *
 * @example
 * ```typescript
 * const api = new SharpAPI('sk_xxx')
 *
 * // Get odds
 * const { data } = await api.odds.get({ league: 'NBA' })
 *
 * // Get arbitrage opportunities
 * const { data: arbs } = await api.arbitrage.get({ min_profit: 1 })
 *
 * // Stream odds (requires WebSocket add-on)
 * const stream = api.stream.odds({ league: 'NBA' })
 * stream.on('odds:update', ({ data }) => console.log(data.book, data.odds))
 * stream.connect()
 * ```
 */
export class SharpAPI {
  private http: HttpClient

  /** Sports endpoints */
  readonly sports: SportsResource
  /** Leagues endpoints */
  readonly leagues: LeaguesResource
  /** Sportsbooks endpoints */
  readonly sportsbooks: SportsbooksResource
  /** Events endpoints */
  readonly events: EventsResource
  /** Odds endpoints */
  readonly odds: OddsResource
  /** Arbitrage endpoints (Hobby+ tier) */
  readonly arbitrage: ArbitrageResource
  /** +EV endpoints (Pro+ tier) */
  readonly ev: EVResource
  /** Middles endpoints (Pro+ tier) */
  readonly middles: MiddlesResource
  /** Game State endpoints — live scores/period/clock (Game State add-on or Enterprise) */
  readonly gamestate: GameStateResource
  /** Account endpoints */
  readonly account: AccountResource
  /** API key management — `/api/v1/account/keys` CRUD. */
  readonly keys: KeysResource
  /** Streaming endpoints (requires WebSocket add-on) */
  readonly stream: StreamResource

  constructor(apiKey: string, options?: Omit<SharpAPIConfig, 'apiKey'>) {
    this.http = new HttpClient({ apiKey, ...options })

    this.sports = new SportsResource(this.http)
    this.leagues = new LeaguesResource(this.http)
    this.sportsbooks = new SportsbooksResource(this.http)
    this.events = new EventsResource(this.http)
    this.odds = new OddsResource(this.http)
    this.arbitrage = new ArbitrageResource(this.http)
    this.ev = new EVResource(this.http)
    this.middles = new MiddlesResource(this.http)
    this.gamestate = new GameStateResource(this.http)
    this.account = new AccountResource(this.http)
    this.keys = new KeysResource(this.http)
    this.stream = new StreamResource(this.http)
  }
}

// =============================================================================
// Default Export & Convenience Functions
// =============================================================================

export default SharpAPI

/** Create a new SharpAPI client */
export function createClient(
  apiKey: string,
  options?: Omit<SharpAPIConfig, 'apiKey'>,
): SharpAPI {
  return new SharpAPI(apiKey, options)
}
