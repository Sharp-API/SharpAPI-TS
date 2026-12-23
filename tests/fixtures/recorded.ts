// Rows recorded from the live API on 2026-12-23, typed. `tsc -p tsconfig.test.json`
// fails here when a type of the SDK and the API disagree: a field the API does not
// send under that name, a missing one, or another value type. Only fields the API
// reference describes are kept, and long lists are cut to two entries.

import type {
  AccountInfo,
  AccountUsage,
  BestOdds,
  ClosingSnapshot,
  Event,
  EventDetail,
  League,
  Market,
  NormalizedOdds,
  OddsBatchEvent,
  OddsComparisonRow,
  Pagination,
  Sport,
} from '../../src/index'

export const odds: NormalizedOdds[] = [
  {
    id: '179820877516166', sportsbook: 'smarkets',
    event_id: 'uae_-_pro_league_alittihadkalba_baniyas_2026-12-23_b2',
    event_uuid: '0f407d889212feb4', sport: 'soccer', league: 'uae_-_pro_league',
    home_team: 'Al-Ittihad Kalba', away_team: 'Bani Yas FC', market_type: 'asian_handicap',
    selection: 'Bani Yas FC', selection_type: 'away', odds_american: 350, odds_decimal: 4.5,
    odds_probability: 0.2222, line: -0.5, event_start_time: '2026-12-23T12:50Z', is_live: true,
    is_active: true, timestamp: '2026-12-23T14:28:36.114333086Z',
    price_updated_at: '2026-12-23T14:28:03.251962Z', volume: 29, last_trade_american: -208,
    last_trade_decimal: 1.481, last_trade_probability: 0.6757,
    last_trade_at: '2026-12-23T13:12:23.129443Z', max_bet: 5.78, best_bid_liquidity: 5.78,
    total_liquidity: 37.86, size_currency: 'GBP', market_id: '186064795', selection_id: '511914224',
    is_alternate_line: true, is_main_line: false, is_stale_pregame_price: false,
    is_player_prop: false,
    home: {
      id: 'al_ittihad_kalba', numerical_id: 29583, name: 'Al-Ittihad Kalba', abbreviation: 'ITT',
    },
    away: { id: 'baniyas', numerical_id: 29589, name: 'Baniyas', abbreviation: 'BNY' },
    sport_ref: { id: 'soccer', name: 'Soccer', numerical_id: 24 },
    league_ref: { id: 'uae_-_pro_league', label: 'UAE - Pro League', numerical_id: 1069 },
    market_ref: { id: 'asian_handicap', label: 'Asian Handicap', numerical_id: 789 },
    sportsbook_ref: { id: 'smarkets', label: 'Smarkets', numerical_id: 46 },
    external_event_id: '45505881', team_id: 'baniyas', grouping_key: 'default:0.5',
  },
  {
    id: '100241936066580', sportsbook: 'kalshi',
    event_id: 'uae_-_pro_league_dubaiunited_hatta_2026-12-23_b2', event_uuid: 'bbe5df11f3a8f4a9',
    sport: 'soccer', league: 'uae_-_pro_league', home_team: 'Hatta', away_team: 'Dubai United',
    market_type: 'double_chance', selection: 'Hatta Or Draw', selection_type: 'home_draw',
    team_side: 'home', odds_american: -525, odds_decimal: 1.19, odds_probability: 0.84, line: null,
    event_start_time: '2026-12-23T12:50Z', is_live: true, is_active: true,
    timestamp: '2026-12-23T14:29:35.545868969Z', price_updated_at: '2026-12-23T14:28:44.601960Z',
    volume: 114756.8, volume_24h: 11885.73, open_interest: 77280.54, max_bet: 2476,
    exchange_token_id: 'KXUAEPLGAME-26DEC23HATDUB-DUB', best_bid_liquidity: 2476,
    size_currency: 'USD', deep_link: 'https://api.sharpapi.io/api/v1/deeplink/100241936066580',
    market_id: 'KXUAEPLGAME-26DEC23HATDUB-DUB', selection_id: 'KXUAEPLGAME-26DEC23HATDUB-DUB_no',
    is_alternate_line: false, is_main_line: true, is_stale_pregame_price: false,
    is_player_prop: false, home: { id: 'hatta', numerical_id: 29595, name: 'Hatta' },
    away: { id: 'dubai_united', numerical_id: 29596, name: 'Dubai United' },
    sport_ref: { id: 'soccer', name: 'Soccer', numerical_id: 24 },
    league_ref: { id: 'uae_-_pro_league', label: 'UAE - Pro League', numerical_id: 1069 },
    market_ref: { id: 'double_chance', label: 'Double Chance', numerical_id: 822 },
    sportsbook_ref: { id: 'kalshi', label: 'Kalshi', numerical_id: 22 },
    external_event_id: 'KXUAEPLGAME-26DEC23HATDUB', grouping_key: 'default',
  },
  {
    id: '6533000377934351101', sportsbook: 'bovada',
    event_id: 'pdc_world_championship_nitinkumar_ryanjoyce_2026-12-23_b2',
    event_uuid: 'e32e8b98f4a61c50', sport: 'darts', league: 'pdc_world_championship',
    home_team: 'Ryan Joyce', away_team: 'Nitin Kumar', market_type: 'player_180s',
    selection: 'Over', selection_type: 'over', odds_american: 450, odds_decimal: 5.5,
    odds_probability: 0.1818, line: 1.5, event_start_time: '2026-12-23T13:45:00Z', is_live: true,
    is_active: true, timestamp: '2026-12-23T14:29:43.725578615Z',
    price_updated_at: '2026-12-23T14:29:43.648683Z', player_name: 'Ryan Joyce',
    stat_category: '180s', market_name: 'Ryan Joyce vs Nitin Kumar Total 180s O/U - Ryan Joyce',
    deep_link: 'https://api.sharpapi.io/api/v1/deeplink/6533000377934351101',
    market_id: 'G-2W-OU.Total 180s O/U - Ryan Joyce.359', selection_id: '2518702611',
    is_alternate_line: false, is_main_line: true, is_stale_pregame_price: false,
    is_player_prop: true, sport_ref: { id: 'darts', name: 'Darts', numerical_id: 9 },
    league_ref: { id: 'pdc_world_championship', label: 'PDC World Championship', numerical_id: 420 },
    market_ref: { id: 'player_180s', label: 'Player 180s', numerical_id: 1577 },
    sportsbook_ref: { id: 'bovada', label: 'Bovada', numerical_id: 14 },
    external_event_id: '35226223', grouping_key: 'ryan_joyce:1.5',
  },
  {
    id: '280615688109225', sportsbook: 'fanduel',
    event_id: 'ebasketball_h2h_gg_league_4x5_mins_chahornets_dalmavericks_2026-12-23_b2m1423',
    event_uuid: '5eb7bd3b84da8216', sport: 'ebasketball',
    league: 'ebasketball_h2h_gg_league_4x5_mins', home_team: 'CHA Hornets (HYPER)',
    away_team: 'DAL Mavericks (TD24)', market_type: '1st_half_total_points', selection: 'Over',
    selection_type: 'over', market_segment: '1st_half', odds_american: -120, odds_decimal: 1.833,
    odds_probability: 0.5455, line: 42.5, event_start_time: '2026-12-23T14:23Z', is_live: true,
    is_active: true, timestamp: '2026-12-23T14:29:45.87183925Z',
    price_updated_at: '2026-12-23T14:29:25.179870Z',
    deep_link: 'https://api.sharpapi.io/api/v1/deeplink/280615688109225',
    market_id: '720.203865930', selection_id: '7017823', external_market_id: '42.636537824',
    is_alternate_line: false, is_main_line: true, is_stale_pregame_price: false,
    is_player_prop: false, sport_ref: { id: 'ebasketball', name: 'eBasketball', numerical_id: 39 },
    market_ref: { id: '1st_half_total_points', label: '1st Half Total Points', numerical_id: 145 },
    sportsbook_ref: { id: 'fanduel', label: 'FanDuel', numerical_id: 19 },
    external_event_id: '36464784', grouping_key: 'default:42.5',
  },
  {
    id: '126475383110630', sportsbook: 'robinhood',
    event_id: 'cricket_uaeghkproperties_zsports_2026-12-23_b2', event_uuid: 'eeea25a45db18c70',
    sport: 'cricket', league: 'cricket', home_team: 'Z Sports', away_team: 'UAE-GHK Properties',
    market_type: 'moneyline', selection: 'Z Sports', selection_type: 'home', odds_american: -133,
    odds_decimal: 1.752, odds_probability: 0.5708, line: null,
    event_start_time: '2026-12-23T16:00Z', is_live: false, is_active: true,
    timestamp: '2026-12-23T14:29:40.006980484Z', price_updated_at: '2026-12-23T13:40:08.112672Z',
    volume: 1006.32, open_interest: 503, exchange_token_id: 'KXT20MATCH-26DEC231100ZSPGHKP-ZSP',
    exchange: 'kalshi', market_id: '78d45dbe-b7e7-4ade-b717-089257b8d8ce:moneyline',
    selection_id: '46a7abe0-a8ff-428f-ba08-8d7228919a79:yes', is_alternate_line: false,
    is_main_line: true, is_stale_pregame_price: false, is_player_prop: false,
    sport_ref: { id: 'cricket', name: 'Cricket', numerical_id: 6 },
    market_ref: { id: 'moneyline', label: 'Moneyline', numerical_id: 878 },
    sportsbook_ref: { id: 'robinhood', label: 'Robinhood', numerical_id: 42 },
    external_event_id: '78d45dbe-b7e7-4ade-b717-089257b8d8ce', grouping_key: 'default',
  },
]

export const best: BestOdds[] = [
  {
    event_id: 'ncaaf_airforcefalcons_utsaroadrunners_2026-12-23_b2', event_name: 'UTSA @ Air Force',
    sport: 'football', league: 'ncaaf', market_type: 'player_passing_touchdowns', selection: 'Over',
    line: 3.5, is_main_line: false,
    best_odds: { american: 2000, decimal: 21, probability: 0.0476, odds_probability: 0.0476 },
    consensus_odds: { american: 2000, decimal: 21, probability: 0.0476, odds_probability: 0.0476 },
    market_hold: 0, best_book: 'bwin',
    all_books: [
      {
        book: 'bwin', sportsbook: 'bwin', odds: { american: 2000, decimal: 21 }, edge: 0,
      },
      {
        book: 'betmgm', sportsbook: 'betmgm', odds: { american: 2000, decimal: 21 }, edge: 0,
      },
    ],
    timestamp: '2026-12-23T14:29:31.066401307Z', price_updated_at: '2026-12-22T20:23:12.858511Z',
    selection_type: 'over', player_name: 'Evan Medders', stat_category: 'passing_touchdowns',
  },
  {
    event_id: 'ncaaf_airforcefalcons_utsaroadrunners_2026-12-23_b2', event_name: 'UTSA @ Air Force',
    sport: 'football', league: 'ncaaf', market_type: '1st_half_winning_margin',
    market_segment: '1st_half', selection: 'Air Force by 13 or more', line: 13, is_main_line: true,
    best_odds: { american: 210, decimal: 3.1, probability: 0.3226, odds_probability: 0.3226 },
    consensus_odds: { american: 210, decimal: 3.1, probability: 0.3226, odds_probability: 0.3226 },
    market_hold: 0, best_book: 'bwin',
    all_books: [
      {
        book: 'bwin', sportsbook: 'bwin', odds: { american: 210, decimal: 3.1 }, edge: 0,
      },
      {
        book: 'betmgm', sportsbook: 'betmgm', odds: { american: 210, decimal: 3.1 }, edge: 0,
      },
    ],
    timestamp: '2026-12-23T14:29:31.066401307Z', price_updated_at: '2026-12-23T13:39:31.397288Z',
    selection_type: 'home',
  },
]

export const comparison: OddsComparisonRow[] = [
  {
    market_type: 'total_goals', selection: 'Over', line: 3.5,
    books: [
      {
        sportsbook: 'bovada', odds_american: 650, odds_decimal: 7.5,
        timestamp: '2026-12-23T14:29:53.016886504Z',
        price_updated_at: '2026-12-23T14:29:25.039074Z',
      },
    ],
    book_holds: [{ sportsbook: 'bovada', hold: 6.7 }],
  },
]

export const events: Event[] = [
  {
    id: 'turkey_-_cup_antalyaspor_erzurumspor_2026-12-23_b2', uuid: 'c5659b433c2ba287',
    previous_ids: ['turkey_-_cup_antalyaspor_erzurum_2026-12-23_b2'],
    external_ids: {
      ballybet: '1030108353', bet105: 'turkey_-_super_lig_antalyaspor_erzurumspor_2026-12-23_b2',
    },
    sport: 'soccer', league: 'turkey_-_cup', home_team: 'BB Erzurumspor', away_team: 'Antalyaspor',
    start_time: '2026-12-23T13:00:00Z', status: 'live', is_live: true, live_book_count: 20,
    book_count: 20, market_count: 45,
    markets: ['2nd_half_asian_total_goals', '2nd_half_both_teams_to_score'],
    books: ['ballybet', 'bet365'], home_competitors: [{ name: 'BB Erzurumspor' }],
    away_competitors: [{ name: 'Antalyaspor' }], updated_at: '2026-12-23T12:59:40Z',
    home_rotation_number: 158228, away_rotation_number: 158229,
  },
  {
    id: 'tennis_men_nikita_mashtakov_oleg_kolninov_2026-12-23', uuid: '', external_ids: {},
    sport: 'tennis', league: 'itf_men', home_team: 'Nikita Mashtakov', away_team: 'Oleg Kolninov',
    status: 'final', completed_at: '2026-12-23T13:46:53Z', is_live: false, live_book_count: 0,
    book_count: 0, market_count: 0, markets: [], books: [],
    home_competitors: [{ name: 'Nikita Mashtakov' }], away_competitors: [{ name: 'Oleg Kolninov' }],
    updated_at: '2026-12-23T13:47:04Z',
  },
]

export const eventDetails: EventDetail[] = [
  {
    id: 'russia_-_khl_admiralvladivostok_sibirnovosibirsk_2026-12-23_b2',
    previous_ids: ['russia_-_khl_sibirnovosibirsk_vladivostok_2026-12-23_b2'],
    external_ids: { bovada: '35187200', goldrush: '31931975' }, sport: 'hockey',
    league: 'russia_-_khl', home_team: 'Sibir Novosibirsk', away_team: 'Admiral Vladivostok',
    start_time: '2026-12-23T12:30:00Z', status: 'live', event_type: 'fixture', is_live: true,
    live_book_count: 6,
    books: [
      {
        id: 'onexbet', name: '1xBet', market_count: 6,
        last_update: '2026-12-23T14:29:41.130444003Z',
      },
      {
        id: 'goldrush', name: 'Goldrush', market_count: 3,
        last_update: '2026-12-23T14:29:43.688764146Z',
      },
    ],
    markets: [
      { type: 'team_total_reg_time', selection_count: 4, book_count: 2 },
      { type: 'puck_line_reg_time', selection_count: 3, book_count: 2 },
    ],
    home_competitors: [{ id: 'sibir_novosibirsk', numerical_id: 27191, name: 'Sibir Novosibirsk' }],
    away_competitors: [{ id: 'admiral_vladivostok', numerical_id: 27174, name: 'Admiral Vladivostok' }],
    updated_at: '2026-12-23T12:32:02Z',
  },
  {
    id: 'ebasketball_h2h_gg_league_-_4x5mins_miaheatdefiant_torraptorssaintjr_2026-12-23_b2',
    external_ids: {}, sport: 'esports', league: 'ebasketball_h2h_gg_league_-_4x5mins',
    home_team: 'TOR Raptors (SAINT JR)', away_team: 'MIA Heat (DEFIANT)', status: 'final',
    event_type: 'fixture', is_live: false, live_book_count: 0, books: [], markets: [],
    home_competitors: [{ name: 'TOR Raptors (SAINT JR)' }],
    away_competitors: [{ name: 'MIA Heat (DEFIANT)' }], updated_at: '2026-12-23T13:54:47Z',
    completed_at: '2026-12-23T14:21:24Z',
    result: {
      event_id: 'ebasketball_h2h_gg_league_-_4x5mins_miaheatdefiant_torraptorssaintjr_2026-12-23_b2',
      sport: 'esports', league: 'ebasketball_h2h_gg_league_-_4x5mins',
      home_team: 'TOR Raptors (SAINT JR)', away_team: 'MIA Heat (DEFIANT)', final_home_score: 54,
      final_away_score: 56, winner: 'away', score_type: 'points',
      event_completed_at: '2026-12-23T14:21:24Z',
    },
    result_access: 'granted',
  },
]

export const eventMarkets: Market[] = [
  {
    market_type: 'moneyline', market_label: 'Moneyline', selection_count: 2, book_count: 1,
    books: ['unibet'],
  },
]

export const sports: Sport[] = [
  {
    id: 'horse_racing', name: 'Horse Racing', numerical_id: 41, event_count: 0, live_count: 0,
    leagues: ['horse'], active: false,
    main_markets: [{ id: 'moneyline', name: 'Moneyline', numerical_id: 878 }],
  },
]

export const leagues: League[] = [
  {
    id: 'esoccer_-_gg_league', display_name: 'Esoccer - GG League', numerical_id: 1235,
    sport: 'esoccer', gender: 'men', region: 'INTERNATIONAL', region_code: 'INT', is_virtual: true,
    event_count: 21, live_count: 2, active: true,
  },
]

export const account: AccountInfo = {
  features: ['odds', 'schedule'], key_id: 'key_example',
  rate_limit: { requests_per_minute: 300, max_books: 15 },
  streaming: { enabled: true, max_connections: 1 }, tier: 'pro',
}

export const usage: AccountUsage = {
  requests_today: 4213, rate_limit: { limit: 300, remaining: 291, reset: 1798036740 },
  active_streams: 1,
}

export const batchEvents: OddsBatchEvent[] = [
  {
    event_id: 'dota_2_ggsel_levelup_2026-12-23_b1', event_name: 'Level UP @ ggsel',
    sport: 'esports', league: 'dota_2', start_time: '2026-12-23T11:00:00Z', is_live: true,
    odds: [
      {
        id: '24928000143904', sportsbook: 'polymarket',
        event_id: 'dota_2_ggsel_levelup_2026-12-23_b1', event_uuid: '3ff3af428550a5d9',
        sport: 'esports', league: 'dota_2', home_team: 'ggsel', away_team: 'Level UP',
        market_type: '2nd_map_moneyline', selection: 'ggsel', selection_type: 'home',
        odds_american: 94905, odds_decimal: 950.05, odds_probability: 0.0011, line: null,
        event_start_time: '2026-12-23T11:00Z', is_live: true, is_active: true,
        timestamp: '2026-12-23T14:29:56.217810518Z',
        price_updated_at: '2026-12-23T13:46:12.361977Z', volume_24h: 62865.488873, max_bet: 14.94,
        exchange_token_id: '740349305363814563265558864785829915106668312733048017442159571043373547521',
        total_liquidity: 106272.23027, size_currency: 'USD',
        deep_link: 'https://api.sharpapi.io/api/v1/deeplink/24928000143904',
        market_id: 'pm_7988899', selection_id: '7988899_ggsel', is_alternate_line: false,
        is_main_line: true, is_stale_pregame_price: false, is_player_prop: false,
        away: {
          id: 'esports_level_up', numerical_id: 10374, name: 'Level UP', abbreviation: 'LVLUP',
          logo: 'https://cdn.sharpapi.io/teams/esports/10374.png',
        },
        sport_ref: { id: 'esports', name: 'Esports', numerical_id: 11 },
        league_ref: { id: 'dota_2', label: 'Dota 2', numerical_id: 139 },
        market_ref: { id: '2nd_map_moneyline', label: '2nd Map Moneyline', numerical_id: 368 },
        sportsbook_ref: { id: 'polymarket', label: 'Polymarket', numerical_id: 29 },
        external_event_id: 'esports_ggsel_levelup_2026-12-23_b2', market_label: '2nd Map Moneyline',
      },
    ],
  },
]

export const closing: ClosingSnapshot = {
  event_id: 'tennis_men_mahmoud_chetouane_oluwaseun_peter_ogunsakin_2026-12-23', sport: 'tennis',
  league: 'itf_men', home_team: 'Mahmoud chetouane', away_team: 'OLUWASEUN PETER OGUNSAKIN',
  event_start_time: '2026-12-23T10:30Z', captured_at: '2026-12-23T10:34:19.916646646Z',
  books: {
    fanatics: {
      captured_at: '2026-12-23T10:34:19.916646646Z', seconds_before_kickoff: -259,
      capture_trigger: 'transition', is_final: true,
      odds: [
        {
          sportsbook: 'fanatics', market_type: '1st_set_moneyline', market_id: '837335633',
          selection: 'Mahmoud chetouane', selection_type: 'home', selection_id: '2055065517',
          canonical_key: 'tennis_men_mahmoud_chetouane_oluwaseun_peter_ogunsakin_2026-12-23:1st_set_moneyline:home',
          odds_american: 110, odds_decimal: 2.1, implied_probability: 0.47619047619047616,
          no_vig_probability: 0.4392764857881136, fair_close_decimal: 2.2764705882352945,
          closing_probability: 0.43126210734183384,
          source_updated_at: '2026-12-23T10:34:13.735914425Z', team_side: 'home',
          market_segment: '1st_set',
        },
        {
          sportsbook: 'fanatics', market_type: 'total_sets', market_id: '837357011',
          selection: 'Over', selection_type: 'over', selection_id: '2055112731',
          canonical_key: 'tennis_men_mahmoud_chetouane_oluwaseun_peter_ogunsakin_2026-12-23:total_sets:over:2.5',
          line: 2.5, odds_american: 125, odds_decimal: 2.25,
          implied_probability: 0.4444444444444444, no_vig_probability: 0.40875912408759124,
          fair_close_decimal: 2.4464285714285716, closing_probability: 0.39617579023535676,
          source_updated_at: '2026-12-23T10:34:13.735914425Z',
        },
      ],
    },
  },
}

export const pages: Pagination[] = [
  {
    limit: 200, offset: 0, count: 200, total: 7636, has_more: true, next_offset: 200,
    next_cursor: 'eyJ0IjoiZXZlbnRzIiwidiI6',
  },
  { limit: 200, offset: 0, count: 33, total: 33, has_more: false, next_offset: null },
]
