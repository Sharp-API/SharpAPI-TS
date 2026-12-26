// Guards every TypeScript snippet in README.md so documentation cannot drift
// out of step with the published types, wire parameters, or starter defaults.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SharpAPI } from '../src/index'
import * as recorded from './fixtures/recorded'

const ROOT = resolve(import.meta.dirname, '..')
const README_PATH = resolve(ROOT, 'README.md')
const README = readFileSync(README_PATH, 'utf8')

interface FencedBlock {
  lang: string
  code: string
  heading: string
}

function extractBlocks(markdown: string): FencedBlock[] {
  const blocks: FencedBlock[] = []
  let heading = ''
  const lines = markdown.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const h = line.match(/^##+\s+(.+)/)
    if (h) heading = h[1].trim()
    const open = line.match(/^```([a-zA-Z0-9_-]+)\s*$/)
    if (!open) continue
    const lang = open[1]
    const body: string[] = []
    i++
    while (i < lines.length && !lines[i].startsWith('```')) {
      body.push(lines[i])
      i++
    }
    blocks.push({ lang, code: body.join('\n'), heading })
  }
  return blocks
}

const TS_BLOCKS = extractBlocks(README).filter((b) => b.lang === 'typescript')

/**
 * Type-checks README TypeScript snippets against `src/index.ts` under the
 * repo's strict compiler options in a single `ts.createProgram` pass (sharing
 * `lib.dom.d.ts` and `src/index.ts` across all snippets).
 */
function typeCheckSnippets(
  snippets: Array<{ name: string; code: string }>,
): Map<string, string[]> {
  const ambientFile = resolve(ROOT, 'tests/__readme_ambient.d.ts')
  const ambientDts = [
    "declare module 'eventsource' { export const EventSource: typeof globalThis.EventSource }",
    "declare module 'ws' { const WebSocket: typeof globalThis.WebSocket; export default WebSocket }",
  ].join('\n')

  const virtualFiles = new Map<string, string>([[ambientFile, ambientDts]])
  const fileByName = new Map<string, string>()

  for (const [index, { name, code }] of snippets.entries()) {
    const virtualFile = resolve(ROOT, `tests/__readme_block_${index}.ts`)
    const hasTopLevelImport = /^\s*import\s+/m.test(code)
    const declaresApi = /\bconst\s+api\s*=/.test(code)
    const needsAsyncWrapper = /\bawait\b/.test(code)

    // Separate top-level imports from executable statements so `await` blocks can
    // sit inside an async function while `import` stays at module top level.
    const importLines: string[] = []
    const bodyLines: string[] = []
    for (const line of code.split('\n')) {
      if (/^\s*import\s+/.test(line)) {
        importLines.push(line)
      } else {
        bodyLines.push(line)
      }
    }

    const preamble: string[] = []
    if (!hasTopLevelImport || !declaresApi) {
      preamble.push(
        "import type { SharpAPI as __SharpAPI } from '@sharp-api/client'",
      )
    }
    if (!declaresApi) {
      preamble.push('declare const api: __SharpAPI')
    }

    const body = bodyLines.join('\n')
    const wrapped = [
      ...importLines,
      ...preamble,
      needsAsyncWrapper
        ? `async function __run() {\n${body}\n}\nvoid __run`
        : body,
    ].join('\n')

    virtualFiles.set(virtualFile, wrapped)
    fileByName.set(name, virtualFile)
  }

  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2020.d.ts', 'lib.dom.d.ts'],
    ignoreDeprecations: '6.0',
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    baseUrl: ROOT,
    paths: {
      '@sharp-api/client': ['src/index.ts'],
    },
  }

  const baseHost = ts.createCompilerHost(options)
  const host: ts.CompilerHost = {
    ...baseHost,
    fileExists: (name) => virtualFiles.has(name) || baseHost.fileExists(name),
    readFile: (name) => virtualFiles.get(name) ?? baseHost.readFile(name),
    getSourceFile: (name, langVersion, onError, shouldCreate) => {
      const text = virtualFiles.get(name)
      if (text !== undefined) {
        return ts.createSourceFile(name, text, langVersion)
      }
      return baseHost.getSourceFile(name, langVersion, onError, shouldCreate)
    },
  }

  const program = ts.createProgram([...virtualFiles.keys()], options, host)
  const results = new Map<string, string[]>()
  for (const [name, virtualFile] of fileByName) {
    const sourceFile = program.getSourceFile(virtualFile)
    if (!sourceFile) {
      results.set(name, ['failed to load virtual README source file'])
      continue
    }
    const diagnostics = ts.getPreEmitDiagnostics(program, sourceFile)
    results.set(
      name,
      diagnostics.map((d) =>
        ts.flattenDiagnosticMessageText(d.messageText, '\n'),
      ),
    )
  }
  return results
}

class FakeEventSource {
  static instances: FakeEventSource[] = []
  closed = false
  private listeners = new Map<string, Array<(event: Event) => void>>()
  constructor(public url: string) {
    FakeEventSource.instances.push(this)
  }
  addEventListener(type: string, listener: (event: Event) => void): void {
    const list = this.listeners.get(type) ?? []
    list.push(listener)
    this.listeners.set(type, list)
  }
  close(): void {
    this.closed = true
  }
  frame(name: string, payload: unknown): void {
    const event = Object.assign(new Event(name), {
      data: JSON.stringify(payload),
    })
    for (const fn of this.listeners.get(name) ?? []) fn(event)
  }
}

class FakeWebSocket {
  static opened: FakeWebSocket[] = []
  readyState = 1
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: ((event: { code: number; reason: string }) => void) | null = null
  constructor(readonly address: string) {
    FakeWebSocket.opened.push(this)
  }
  send(): void {}
  close(): void {}
  receive(message: object): void {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
}

describe('README.md examples', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    FakeEventSource.instances = []
    FakeWebSocket.opened = []
  })

  it('every TypeScript block compiles cleanly under strict mode against src/index.ts', () => {
    expect(TS_BLOCKS.length).toBeGreaterThanOrEqual(6)
    const snippets = [
      // Positive control: prove the compiler harness catches an invalid SDK call.
      {
        name: '__positive_control__',
        code: "const bad = api.stream.odds({ nonexistent_param: 'x' })",
      },
      ...TS_BLOCKS.map((block, index) => ({
        name: `README block #${index + 1} (${block.heading})`,
        code: block.code,
      })),
    ]
    const results = typeCheckSnippets(snippets)
    expect(results.get('__positive_control__')?.length ?? 0).toBeGreaterThan(0)
    for (const [index, block] of TS_BLOCKS.entries()) {
      const name = `README block #${index + 1} (${block.heading})`
      expect(results.get(name), name).toEqual([])
    }
  })

  it('Quick Start leads with a Free-tier bounded odds call and labels paid calls', () => {
    const quickStart = TS_BLOCKS.find((b) => b.heading === 'Quick Start')
    if (!quickStart) throw new Error('Quick Start block missing')
    const code = quickStart.code

    const calls = [
      ...code.matchAll(/\bapi\.([a-z_]+)\.([a-zA-Z_]+)\s*\(/g),
    ].map((m) => `${m[1]}.${m[2]}`)
    expect(calls[0]).toMatch(/^odds\.(get|best)$/)
    expect(code).toContain('limit: 200')
    expect(code).toContain("market: 'moneyline'")
    expect(code).toContain('Free+')
    expect(code).toContain('Hobby+')
    expect(code).toContain('Pro+')
  })

  it('every README odds stream call filters by market', () => {
    const streamCalls = [
      ...README.matchAll(/api\.stream\.(odds|oddsWs|all)\(\{([\s\S]*?)\}\)/g),
    ]
    expect(streamCalls.length).toBeGreaterThanOrEqual(2)
    for (const match of streamCalls) {
      const args = match[2]
      // Opportunities-only WS streams (e.g. channels: ['ev', 'arbitrage']) do not stream odds.
      if (
        /\bchannels\s*:\s*\[[^\]]*'(?:ev|arbitrage|middles|low_hold|gamestate)'/.test(
          args,
        )
      ) {
        continue
      }
      expect(args, `stream call missing market filter:\n${match[0]}`).toMatch(
        /\bmarket\s*:/,
      )
    }
  })

  it('Quick Start, Pagination, SSE, WS, and Error Handling snippets run against recorded fixtures', async () => {
    const requestedUrls: string[] = []
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input)
      requestedUrls.push(url)
      const path = new URL(url).pathname
      if (path === '/api/v1/odds') {
        return new Response(
          JSON.stringify({
            data: recorded.odds,
            pagination: { ...recorded.pages[1], next_cursor: null },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (path === '/api/v1/opportunities/arbitrage') {
        return new Response(JSON.stringify({ data: recorded.arbitrage }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (path === '/api/v1/opportunities/ev') {
        return new Response(JSON.stringify({ data: recorded.ev }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (path === '/api/v1/opportunities/middles') {
        return new Response(JSON.stringify({ data: recorded.middles }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({ error: { code: 'not_found', message: path } }),
        {
          status: 404,
        },
      )
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('EventSource', FakeEventSource)
    vi.stubGlobal('WebSocket', Object.assign(FakeWebSocket, { OPEN: 1 }))

    const logs: unknown[][] = []
    const fakeConsole = {
      log: (...args: unknown[]) => logs.push(args),
      info: (...args: unknown[]) => logs.push(args),
      error: (...args: unknown[]) => logs.push(args),
    }

    const runnable = TS_BLOCKS.filter((b) => b.heading !== 'Node.js')
    expect(runnable.length).toBeGreaterThanOrEqual(5)

    const api = new SharpAPI('sk_test')
    for (const block of runnable) {
      const stripped = block.code
        .replace(/^\s*import\s+.*$/gm, '')
        .replace(/\bconst\s+api\s*=\s*new\s+SharpAPI\([^)]*\)/g, '')
      const js = ts.transpileModule(
        `async function __exec(api, console) {\n${stripped}\n}`,
        {
          compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
          },
        },
      ).outputText
      const run = new Function(`${js}\nreturn __exec`)() as (
        client: SharpAPI,
        c: typeof fakeConsole,
      ) => Promise<void>
      await run(api, fakeConsole)
    }

    // Verify Quick Start + Pagination sent bounded market-scoped odds calls.
    const oddsUrls = requestedUrls.filter(
      (u) => new URL(u).pathname === '/api/v1/odds',
    )
    expect(oddsUrls.length).toBeGreaterThanOrEqual(2)
    for (const u of oddsUrls) {
      const q = new URL(u).searchParams
      expect(q.get('league')).toBe('nba')
      expect(q.get('market')).toBe('moneyline')
      expect(q.get('limit')).toBe('200')
    }

    // Verify SSE stream sent market=moneyline and handles live frames without throwing.
    expect(FakeEventSource.instances.length).toBeGreaterThanOrEqual(1)
    const sseQuery = new URL(FakeEventSource.instances[0].url).searchParams
    expect(sseQuery.get('channel')).toBe('odds')
    expect(sseQuery.get('market')).toBe('moneyline')
    FakeEventSource.instances[0].frame('snapshot', { odds: recorded.odds })
    FakeEventSource.instances[0].frame('odds:update', {
      odds: [{ id: recorded.odds[0].id, odds_american: 360 }],
    })
    FakeEventSource.instances[0].frame('odds:removed', {
      ids: [recorded.odds[0].id],
    })
    FakeEventSource.instances[0].frame('snapshot:complete', { total_odds: 1 })

    // Verify WS odds stream sent market=moneyline and handles live frames.
    expect(FakeWebSocket.opened.length).toBeGreaterThanOrEqual(2)
    const wsOddsQuery = new URL(FakeWebSocket.opened[0].address).searchParams
    expect(wsOddsQuery.get('market')).toBe('moneyline')
    FakeWebSocket.opened[0].receive({ type: 'initial', data: recorded.odds })
    FakeWebSocket.opened[0].receive({ type: 'snapshot:complete' })
    FakeWebSocket.opened[1].receive({ type: 'ev:detected', data: recorded.ev })

    expect(logs.length).toBeGreaterThan(0)
  })
})
