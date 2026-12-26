import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../i18n'
import './release-center.css'

const feedUrl = 'https://turtleclient.de/api/web/changelog'
const products = ['client', 'launcher'] as const
type Product = typeof products[number]
type Entry = { version: string; date: string; title: string; description?: string; items: string[] }
type History = Record<Product, Entry[]>

const empty: History = { client: [], launcher: [] }
const names = { client: 'TurtleClient', launcher: 'Turtle Launcher' }

function entries(value: unknown): Entry[] {
  return Array.isArray(value) ? value.filter((r): r is Entry =>
    r && typeof r.version === 'string' && typeof r.title === 'string' &&
    typeof r.date === 'string' && Array.isArray(r.items) && r.items.every((i: unknown) => typeof i === 'string'),
  ) : []
}

function newer(version: string, previous: string | null): boolean {
  const next = version.split('.').map(Number)
  if (next.length !== 3 || next.some(v => !Number.isInteger(v))) return false
  if (!previous) return true
  const old = previous.split('.').map(Number)
  const index = next.findIndex((v, i) => v !== old[i])
  return index !== -1 && next[index]! > old[index]!
}

export function ReleaseCenter() {
  const [history, setHistory] = useState(empty)
  const [failed, setFailed] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [product, setProduct] = useState<Product>('client')
  const [notices, setNotices] = useState<Partial<Record<Product, Entry>>>({})
  const dialog = useRef<HTMLDialogElement>(null)
  const locale = useLocale()
  const de = locale.startsWith('de')
  const words = de
    ? { close: 'Schließen', retry: 'Erneut versuchen', error: 'Changelog derzeit nicht erreichbar.', wait: 'Changelog wird geladen …', empty: 'Keine Einträge.', new: 'Neu' }
    : { close: 'Close', retry: 'Retry', error: 'Release notes are currently unavailable.', wait: 'Loading release notes…', empty: 'No entries.', new: 'New' }

  useEffect(() => {
    let active = true
    let pending = false
    const controller = new AbortController()
    async function read() {
      if (pending) return
      pending = true
      try {
        const response = await fetch(feedUrl, { credentials: 'omit', signal: controller.signal })
        if (!response.ok) throw Error()
        const data = await response.json()
        const next = { client: entries(data.releases), launcher: entries(data.launcher_releases) }
        if (!next.client.length && !next.launcher.length) throw Error()
        if (!active) return
        setHistory(next)
        setFailed(false)
        const found: Partial<Record<Product, Entry>> = {}
        for (const kind of products) {
          const latest = next[kind][0]
          const key = 'turtle-release-seen-' + kind
          if (!latest || !newer(latest.version, localStorage.getItem(key))) continue
          localStorage.setItem(key, latest.version)
          found[kind] = latest
        }
        if (Object.keys(found).length) setNotices(current => ({ ...current, ...found }))
      } catch {
        if (active) setFailed(true)
      } finally {
        pending = false
      }
    }
    void read()
    const timer = window.setInterval(() => { if (!document.hidden) void read() }, 300_000)
    return () => {
      active = false
      controller.abort()
      window.clearInterval(timer)
    }
  }, [refresh])

  useEffect(() => {
    if (!Object.keys(notices).length) return
    const timeout = window.setTimeout(() => setNotices({}), 12_000)
    return () => window.clearTimeout(timeout)
  }, [notices])

  function show(kind: Product) {
    setProduct(kind)
    if (!dialog.current?.open) dialog.current?.showModal()
  }

  return <>
    <button className="turtle-release-button" type="button" onClick={() => show('client')}>Changelogs</button>
    <dialog ref={dialog} className="turtle-release-dialog" aria-label="Changelogs">
      <header><h2>Changelogs</h2><button type="button" className="turtle-release-button" onClick={() => dialog.current?.close()}>{words.close}</button></header>
      <nav aria-label="Changelogs">
        {products.map(kind => <button key={kind} aria-pressed={kind === product} type="button"
          className="turtle-release-button" onClick={() => setProduct(kind)}>{names[kind]}</button>)}
      </nav>
      <section>
        {history[product].length === 0 && <p>{failed ? words.error : history.client.length || history.launcher.length ? words.empty : words.wait}</p>}
        {failed && <button className="turtle-release-button" type="button" onClick={() => setRefresh(n => n + 1)}>{words.retry}</button>}
        {history[product].map(release => <article key={release.version}>
          <div className="turtle-release-version"><strong>{release.version}</strong><time>{release.date}</time></div>
          <div><h3>{release.title}</h3>{release.description && <p>{release.description}</p>}
            {release.items.length > 0 && <ul>{release.items.map((item, index) => <li key={index}>{item}</li>)}</ul>}</div>
        </article>)}
      </section>
    </dialog>
    <div className="turtle-release-notices" aria-live="polite">
      {products.map(kind => {
        const entry = notices[kind]
        if (!entry) return null
        return <div key={kind} className="turtle-release-notice">
          <button type="button" onClick={() => show(kind)}>
            <strong>{words.new} · {names[kind]} {entry.version}</strong><span>{entry.title}</span>
          </button>
          <button type="button" aria-label={words.close} onClick={() =>
            setNotices(current => ({ ...current, [kind]: undefined }))}>×</button>
        </div>
      })}
    </div>
  </>
}
