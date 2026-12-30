# Changelog

All notable changes to `@sharp-api/client` are documented here.

## Unreleased

### Added

- `devig_method` (`'power'`, `'multiplicative'`, `'additive'`, `'worst_case'` or `'best_case'`) on `ev.get()`, on the SSE streams `opportunities()` and `all()`, and on `stream.oddsWs()` for its `ev` channel: how the bookmaker's margin is taken out of the sharp book's prices. The API uses `power` when it is not named.

## 0.8.1 — 2026-12-29

### Fixed

- The prices that the client works out are rounded as the API rounds them: a tie goes up. American -8000 gave 1.012 in decimal, and the API says 1.013. Of all American prices from -100000 to 100000, two had a last digit that was one too low: -8000 and -40000.

## 0.8.0 — 2026-12-29

### Added

- `odds_format` (`'american'`, `'decimal'` or `'probability'`) on `odds.get()`, `odds.best()`, `odds.batch()`, `ev.get()`, `arbitrage.get()`, `middles.get()` and every price stream: the format in which the API sends the price.
- The arbitrage types name six fields the API sends. `ArbitrageLeg`: `max_bet` and `size_currency` (the largest bet the leg takes) and `price_updated_at`. `ArbitrageOpportunity`: `is_team_total`, `team_name` and `team_side`.

### Fixed

- A row with one price has all three again. The API sends such rows when a request names `odds_format`, and from February 1, 2027 also when it names none: `odds_american` only. `odds_decimal` and `odds_probability` then read `undefined`, although the types promise them. The client now works out the prices that were not sent, in answers and in stream messages. Update before that day if your code reads them.

### Changed

- The comment on `ArbitrageOpportunity.estimated_net_profit_percent` says what the field is: `profit_percent` minus a flat 0.2.

## 0.7.1 — 2026-12-26

### Added

- `StreamParams.market` (`string | string[]`) so SSE and WebSocket odds streams (`stream.odds()`, `stream.oddsWs()`, `stream.all()`) can filter by market type in TypeScript without type casts.
- Automated README contract tests compiling TypeScript snippets under strict mode and checking tier labels, `limit: 200`, and market-scoped stream filters.

### Changed

- README Quick Start and streaming examples now use `limit: 200`, clear plan labels (`+EV` on Pro, Arbitrage on Hobby, Streaming as a paid add-on), and `market: 'moneyline'` on live odds streams, and fix minor TypeScript snippet type issues.

## 0.7.0 — 2026-12-23

### Fixed

- The types of all REST answers now name the fields the API sends. The client has always returned rows exactly as they
  arrive, in snake_case, but most types named other fields, so `row.homeTeam` compiled and read `undefined`. TypeScript
  now reports those reads. **Breaking** for code that does not compile any more; at runtime the client returns the same
  objects as before.

  | Type | Before | Now |
  | --- | --- | --- |
  | `NormalizedOdds` | `eventId`, `homeTeam`, `awayTeam`, `marketType`, `selectionType`, `eventStartTime`, `isLive` | the same names in snake_case, such as `event_id` and `home_team` |
  | `NormalizedOdds` | `odds.american`, `odds.decimal`, `odds.probability` | `odds_american`, `odds_decimal`, `odds_probability` |
  | `NormalizedOdds` | `status` | `is_live` and `is_active` |
  | `Event` | `homeTeam`, `awayTeam`, `startTime`, `isLive` | `home_team`, `away_team`, `start_time`, `is_live` |
  | `EVOpportunity` | `eventId`, `eventName`, `marketType`, `sharpBook`, `fairProbability`, `evPercentage`, `kellyPercent`, `detectedAt` | the same names in snake_case, such as `ev_percentage` |
  | `EVOpportunity` | `odds`, `sharpOdds` | `odds_american` and `odds_decimal`, `no_vig_odds` |
  | `ArbitrageOpportunity` | `eventId`, `eventName`, `marketType`, `profitPercent`, `impliedTotal`, `detectedAt` | the same names in snake_case, such as `profit_percent` |
  | `ArbitrageLeg` | `odds`, `stakePercent`, `selectionType` | `odds_american` and `odds_decimal`, `stake_percent`; there is no selection type on a leg |
  | `MiddleOpportunity` | `side1.odds.american` and the like | `side1.odds_american` and the like |
  | `Sport` | `slug`, `eventCount` | `id`, `event_count` |
  | `League` | `name`, `slug`, `sportId`, `country` | `display_name`, `id`, `sport`, `region` |
  | `AccountInfo` | `key.id`, `key.tier` | `key_id`, `tier` |
  | `AccountInfo` | `limits.requestsPerMinute`, `limits.maxBooks`, `limits.maxStreams` | `rate_limit.requests_per_minute`, `rate_limit.max_books`, `streaming.max_connections` |
  | `AccountInfo` | `features.ev` and the other three flags | `features`, a list of names |
  | `account.usage()` | `requests`, `streams` | `requests_today`, `active_streams` |
  | `APIResponse` | `meta.pagination`, `meta.count`, `meta.total`, `meta.updated` | `pagination`, `pagination.count`, `pagination.total`, `updated_at` |

- `main: true` returns only main lines. It was sent as `main`, which the API refuses on `odds.get()` and ignores on
  `odds.best()`. It is now sent as `is_main_line`.
- `sports.get(id)`, `leagues.get(id)` and `sportsbooks.get(id)` work. They asked for addresses the API does not have
  and always failed with a 404. They now find the row in the list, and reject an unknown ID with
  `code: 'not_found'`.
- The filters of `stream.oddsWs()` work, and hold after a reconnect. They were sent in a message that did not set them,
  so the stream carried every game. They are in the address now.
- WebSocket handlers get the events the server sends: `odds:update` and `snapshot:complete` instead of `odds_update` and
  `snapshot_complete`, which it never sent, and new `odds:removed`, `opportunities_snapshot`, `book:status`,
  `filters_updated`, `resync_required`, `low_hold:*` and `gamestate:*`. Each message is typed by its event.
- The odds-comparison example takes start times from `events.list()`. Odds rows lose `event_start_time` on January 20,
  2027.

### Changed

- **Breaking:** five calls have new return types, which describe what the API answers: `odds.best()` returns
  `BestOdds[]`, `odds.comparison()` `OddsComparisonRow[]`, `events.get()` `EventDetail`, `events.markets()` `Market[]`
  and `account.usage()` `AccountUsage`.
- **Breaking:** `odds.comparison()` requires `event`, one event ID, and `odds.best()` at least one of `sport`, `league`
  or `event`. The API refuses a call without them.
- **Breaking:** `books` on `ClosingSnapshot` holds one object per sportsbook, as the API sends it: the prices are in its
  `odds`, next to `captured_at`, `capture_trigger` and `is_final`. The type said it was the list of prices.
- **Breaking:** `WebSocketMessage` takes the event name as its type parameter: `WebSocketMessage<'odds:update'>`. A
  changed row in `odds:update` carries only `id`, `event_id` and the fields that can change (`OddsChange`), so merge it
  into the row you hold. A field that is `null` there has no value any more.
- **Breaking:** `sportsbook` and `market` in `OddsBatchFilters` take one value. The API refuses a list there.
- **Breaking:** fields the API can leave out are optional, such as `is_active` on odds rows and `start_time` on events.
- **Breaking:** `ev_percentage`, `fair_probability`, `no_vig_odds`, `kelly_percent` and `market_width` on +EV rows can
  be `null`: the edge is not known while the sharp price is suspended (`is_suspended`).
- **Breaking:** `LowHoldOpportunity` lists its fields and no longer accepts any other name. `home`, `away` and the
  `*_ref` objects are on odds rows only, so the opportunity types do not name them any more.
- `EventStatus` has one more value, `postponed`.

### Added

- `pagination` on `APIResponse`, and `cursor` on `OddsParams`, `EventsParams` and `EVParams`, to read a list page by
  page: see "Pagination" in the README. `EVParams` and `ArbitrageParams` also have `live` and `offset`.
- `meta.books` and `meta.store` on `APIResponse`: which sportsbooks a page of odds covers, and why a page is empty.
- Every other documented field of these answers, such as `price_updated_at`, `deep_link` and `max_bet` on odds rows, or
  `deep_link`, `line_unchanged` and `warnings` on opportunities.
- `stream.oddsWs()` takes `channels` (`odds`, `ev`, `arbitrage`, `middles`, `low_hold`, `gamestate`), `sport`, `market`,
  `eventId`, `min_ev` and `min_profit`, and `updateFilters()` replaces the filters without a reconnect.
- `odds_probability` on `OddsValue`. `probability` has the same value and is deprecated.
- Closing prices have their fair price and probabilities: `no_vig_probability`, `fair_close_decimal` and
  `closing_probability`.

### Deprecated

- `event_start_time` on `NormalizedOdds`. The API removes it on January 20, 2027. Use `start_time` from `events.list()`
  or `odds.batch()`.

### Removed

- **Breaking:** `arbitrage.csv()`, and `format` on `ArbitrageParams`. The API has no CSV answer, and the method sent no
  API key, so it only ever returned an error. Use `arbitrage.get()`.
- **Breaking:** `missing_events` on `OddsBatchResponse`. The API does not send it: an ID without odds, or one it does
  not know, is left out of `events`.
- **Breaking:** `name`, `slug`, `active` and `features` on `Sportsbook`, deprecated in 0.6.0. The API never sent them.

## 0.6.0 — 2026-11-24

### Added

- `last_trade_american`, `last_trade_decimal`, `last_trade_probability` and `last_trade_at` on
  `NormalizedOdds`: the price an exchange selection last traded at, in the row's three price
  formats, and when. Exchanges only (Smarkets). The API sends all four or none; absent means no
  known trade. Most rows carry none, and a print can be hours or days old.
- `is_team_total`, `team_name` and `team_side` on `LowHoldOpportunity`, the team-total keys the API has sent on every
  low-hold row since 2026-11-16. `is_team_total` is `true` for every market type containing `team_total`. `team_name`
  names the team whose total it is, and is `null` on rows that are not team totals. Both sides of a team-total row are
  that team's total: the API does not list a team-total pair whose team it cannot name. `team_side` is `'home'` or
  `'away'`, the row's `home_team` or `away_team`, and is absent when the team did not match one of the event's teams.
- `Sportsbook` now declares every field `sportsbooks.list()` returns, under its wire name:
  `display_name`, `short_name`, `category`, `is_sharp`, `has_live_odds`, `has_player_props`,
  `pricing_model`, `is_pickem`, `has_limits`, `requires_tier`, `status`, `event_count`,
  `last_update`, `coming_soon`, `currently_serving`, `idle_reason` and `outage`. `regions` and
  the optional `numerical_id` were already declared. `pricing_model` is `'back'` on an ordinary
  book and `'lay'` on an exchange's lay side, whose prices cannot be compared with back prices.
  `has_limits` is `null` when no rows have been observed, which is not `false`. `event_count`
  counts matches only; futures are not counted. `idle_reason` is `'no_demand'`, `'feed_gap'`,
  `'paused'` or `null`. `outage` is typed by the new exported `SportsbookOutage` (`extended`,
  `unobserved_since`, `threshold_hours`): an object only on a `feed_gap` row when SharpAPI knows
  when the data stopped, `null` on every other row.
- `logo` on `Sportsbook`: a link to the book's logo, a square PNG, or `null` when the book has no
  logo yet. The API sends it on every row. It is declared optional, so a hand-built `Sportsbook`
  does not have to supply it.
- One way this can affect a build: code that builds its own `Sportsbook` object by hand, a test
  mock for example, must now supply the newly required fields (every field above except `logo`
  and `numerical_id`). Nothing changes at runtime: the client returns the same objects as before.

### Fixed

- SSE streams now deliver the server's events. The server names every SSE event
  (`snapshot`, `odds:update`, `arb:detected`, ...), and the stream listened only
  for unnamed messages, so apart from `heartbeat` no handler was ever called.
- `api.stream.odds()`, `all()` and `event()` now get the channel they name. They
  sent `type=` and `eventId=`, which the server ignores, so they streamed the
  default opportunities channel, not filtered by event. The stream now sends
  `channel=` and `event_id=`.
- An `error` event from the server no longer makes the stream reconnect: the
  connection stays open. A dropped connection still reconnects.
- `displaced` with `reconnect: false` (a newer connection on the same API key took
  the stream) now stops the stream instead of reconnecting and displacing the
  newer one.

### Changed

- **Breaking:** `StreamEventType` is now the server's event names (`connected`,
  `snapshot`, `snapshot:complete`, `odds:update`, `odds:locked`, `odds:removed`,
  `book:status`, the `ev:`/`arb:`/`middles:`/`low_hold:` `detected` and `expired`
  events, `gamestate:snapshot`, `gamestate:update`, `gamestate:final`,
  `filter_warning`, `resync_required`, `displaced`, `heartbeat`, `error`). The
  server never sent `initial` or `update`, so handlers on them were never
  called: use `snapshot` and `odds:update`. `odds:update` rows are compact
  deltas; merge each into the row from `snapshot` by `id`.
- Handlers get the payload as sent, under wire keys, typed per event
  (`StreamEventPayloads`). The SSE stream methods return `StreamManager` without
  a row type; the type parameter is kept so existing annotations compile.

### Deprecated

- `name`, `slug`, `active` and `features` on `Sportsbook`. The API has never sent them, so each
  reads `undefined`. Read `display_name` instead of `name`, `id` instead of `slug`, and
  `status === 'active'` instead of `active` (or `currently_serving`, for whether the book has
  data right now). `features` has no replacement. All four keep their old types, so code that
  reads them still compiles.

## 0.5.1 — 2026-11-02

### Changed

- After a WebSocket close with code 1012 (server updating), the stream now keeps
  retrying until it is connected again, instead of giving up after 5 attempts
  (about 31 seconds). The wait between attempts doubles up to 30 seconds and stays
  there, and refused attempts in that window emit `reconnecting`, not `error`.
  Closes for auth, access and rate limits (4001, 4003, 4029) still stop it, and any
  other dropped connection keeps the 5-attempt limit.

## 0.5.0 — 2026-11-01

### Added

- `season_type` (`'Preseason'` or `'Regular Season'`, exported as `SeasonType`) on `Event` and `NormalizedOdds`, absent when the API does not know it, and a `season_type` filter on `events.list()`, `odds.get()` and the SSE stream params. WebSocket subscribe does not take it.
- Requests now identify the SDK with a `User-Agent: sharpapi-ts/<version>` header in
  Node and other server runtimes. Browsers do not let a page set this header, so
  browser requests are unchanged.
- `EventStatus` type, exported: `'upcoming' | 'live' | 'final' | 'unconfirmed'`.
- `Event.last_seen` (optional): on an `unconfirmed` event from `events.get()`, for a
  key with the Game State add-on, the last score the live feed showed before it
  dropped the game (`home_score`, `away_score`, `score_type`, `game_period`,
  `game_clock`, `seen_at`). It is not a final result. Wire keys are snake_case.

### Changed

- A WebSocket close with code 1012 ("Service Restart", sent when SharpAPI updates its
  servers) now emits a new `reconnecting` event instead of `error`, then reconnects as
  before. Every deploy used to reach `error` handlers and logs as a failure. Code that
  listened for `error` to notice these disconnects should listen for `reconnecting`;
  every other unexpected close still emits `error`.
- `package.json` now declares `engines: { node: ">=20" }`, up from `>=18`, matching
  the Node versions CI tests (20, 22 and 24). Node 18 reached end-of-life on
  2025-04-30. No code changed. On Node 18, npm prints an `EBADENGINE` warning at
  install time; it refuses the install only when `engine-strict` is set.

### Removed

- `add_sportsbook` is no longer declared on `OddsParams`, `ArbitrageParams`,
  `EVParams` or `StreamParams`. The API does not implement this parameter and
  answers `400` when it is sent, so the declaration was misleading.

### Fixed

- `odds.get()`, `odds.best()` and `odds.comparison()` now send the event filter under
  the API's canonical `event_id` query key. They previously sent `event`, a deprecated
  alias, so every call filtering by event came back with `Deprecation` and
  `Warning: 299` headers. The `event` field on `OddsParams`
  is unchanged — no caller needs to change anything.
- The `live` filter is now sent under the API's canonical `is_live` query key, from
  every method that takes it, including `events.list()` and `middles.get()`. It was
  previously sent as `live`, a deprecated alias. The `live` field is unchanged — no
  caller needs to change anything.
- `Event.status` declared `'upcoming' | 'live' | 'ended'`. The API never sends
  `ended`, and the two states it does send besides those, `final` and
  `unconfirmed`, were missing. It is now `EventStatus`. `events.get()` returns
  `unconfirmed` for a game the live feed dropped before an end-of-game frame; no
  list or filter carries it. Code that compared `status` with `'ended'` no longer
  compiles; that comparison was never true.

### Security

- Authenticated REST requests now reject redirects, preventing credentials and request bodies from being forwarded to another origin.
- Packages are published only from a version tag, which only repository admins can
  create, through a protected `release` environment that accepts no other ref.

## 0.4.2 — 2026-07-02

### Added — suspended-opportunity state

- `EVOpportunity` gains optional `is_suspended` (`boolean`) and
  `suspended_since` (unix seconds, present only while suspended). When the
  sharp reference (Pinnacle) momentarily suspends a live market, the engine
  keeps the opp visible-but-suspended under the same stable `id` with the
  edge hidden, instead of dropping and re-adding it — consumers can grey the
  row and keep it in place across resume. Wire keys are snake_case.
- These fields may be absent; treat a missing value as not suspended.
  Additive optional fields — non-breaking, matching
  the `team_side` / `market_segment` precedent.

### Changed

- `package.json` now declares `engines: { node: ">=18" }`, matching the
  Node 18/20/22 CI matrix (metadata only; no runtime change).

## 0.4.1 — 2026-06-02

### Added — structured `team_side` + `market_segment`

- `NormalizedOdds`, `EVOpportunity`, and `ClosingOdd` gain optional `team_side`
  (`'home' | 'away' | 'draw' | 'over' | 'under'`) and `market_segment`
  (`string`). Wire keys are snake_case (the client returns raw JSON without key
  transforms), matching `is_active`.
- `team_side` is the raw structured side decomposed out of the compound
  `selectionType` / `selection_type` vocabulary — prefer it over parsing compound
  prefixes like `'home_over'`. `market_segment` is the canonical contest slice.
- `NormalizedOdds.selectionType` widened with `(string & {})` so it accepts the
  team-total compound forms (`'home_over'`, ...) the server emits without a major
  bump. Additive, non-breaking.

## 0.4.0 — 2026-06-02

### Changed

- `NormalizedOdds.timestamp` documented as the **delivery / last-refreshed**
  feed-freshness timestamp (advances every ingest cycle), rather than a
  price-last-changed time. The API now populates this field
  (previously always `null`). The removed `odds_changed_at` / `last_seen_at` /
  `wire_received_at` were never modeled by this SDK, so no type change is
  needed.

### Added

- `NormalizedOdds.is_active` (boolean). `false` indicates the market is
  suspended/closed with the price frozen, exposed as a queryable field.
  Absent on the wire is treated as `true`.
- `'odds:locked'` `WebSocketEventType` — supplementary stream event carrying the
  suspended subset of a delta. The rows also
  arrive in the normal odds update with `is_active: false`.

### Backward compatibility

- Additive optional field; existing code is unaffected.

## 0.3.2 — 2026-05-07

### Changed

- Update `repository.url` and `bugs` URLs in `package.json` to use the
  canonical `SharpAPI-TS` repo name (was lowercase `sharpapi-ts`,
  redirected by GitHub but worth making canonical on npm). Metadata-only
  release; no code changes.

## 0.3.1 — 2026-05-06

### Added — TeamRef metadata

`TeamRef` (and the `Team` reference-endpoint shape) gain five additional
optional fields:

- `logo` — full CDN URL.
- `city` — e.g. `"Arizona"` for the Diamondbacks.
- `mascot` — e.g. `"Diamondbacks"`.
- `conference` — e.g. `"NL"`, `"AFC"`, `"Western"`.
- `division` — e.g. `"West Division"`, `"NL East"`, `"Pacific Division"`.

All five default to `undefined` and are additive — older servers omit
them and 0.3.0 client code keeps working unchanged.

## 0.3.0 — 2026-05-06

### Added — nested refs

Every odds row, opportunity row, and reference-list row may now carry
optional structured reference objects alongside the existing flat fields.
All new fields are **optional and additive** — clients on older API
versions (or talking to older API servers) see `undefined` and behave
identically.

New interfaces:

- `TeamRef` — `{ id?, numerical_id?, name?, abbreviation? }` (latter only
  on team-sport competitors)
- `SportRef` — `{ id?, name?, numerical_id? }`
- `EntityRef` — `{ id?, label?, numerical_id? }` (used for league /
  market / sportsbook refs)
- `NestedRefs` — bundle (`home`, `away`, `sport_ref`, `league_ref`,
  `market_ref`, `sportsbook_ref`) extended onto row-shaped types
- `Market` — `{ market_type, market_label?, ..., numerical_id? }` for
  the `/markets` reference endpoint
- `Team` — `{ id, name?, sport?, league?, abbreviation?, numerical_id? }`
  for the `/teams` reference endpoint

Existing types now extend `NestedRefs`:

- `NormalizedOdds`, `EVOpportunity`, `ArbitrageOpportunity`,
  `MiddleOpportunity`
- `Event` extends a subset (`home`, `away`, `sport_ref`, `league_ref` —
  no per-book / per-market refs on the event row itself)

New optional fields on existing types:

- `ArbitrageLeg` — `sportsbook_ref?: EntityRef`
- `ClosingOdd` — `market_ref?: EntityRef`, `sportsbook_ref?: EntityRef`
- `ClosingSnapshot` — `home?`, `away?`, `sport_ref?`, `league_ref?`
- `Sport`, `League`, `Sportsbook` — `numerical_id?: number`

New typed shape:

- `LowHoldOpportunity` — was previously untyped. Now a typed interface
  so nested refs surface alongside the flat fields.

### Backward compatibility

No existing field was renamed, retyped, or removed. Code that does not
reference the new properties continues to compile without changes.
