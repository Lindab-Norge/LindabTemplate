import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'

interface Project {
  id: string
  title: string
  postal_code: string | null
  municipality: string | null
  estimated_value: number | null
  construction_start: string | null
  ventilation_firm: string | null
  published_at: string | null
  scraped_at: string
  source_url: string
}

const PAGE_SIZE = 25

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [scraping, setScraping] = useState(false)
  const [scrapeMsg, setScrapeMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const from = page * PAGE_SIZE
    const { data, count: total } = await supabase
      .from('pr_projects')
      .select('id, title, postal_code, municipality, estimated_value, construction_start, ventilation_firm, published_at, scraped_at, source_url', {
        count: 'exact',
      })
      .order('scraped_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
    setProjects(data ?? [])
    setCount(total ?? 0)
    setLoading(false)
  }, [page])

  useEffect(() => { load() }, [load])

  async function scrapeNow() {
    setScraping(true)
    setScrapeMsg(null)
    try {
      const res = await fetch(
        'https://mbylgzmqqwiizncgaxla.supabase.co/functions/v1/scrape-projects',
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      )
      const data = await res.json()
      if (data.error) {
        setScrapeMsg(`Feil: ${data.error}`)
      } else {
        setScrapeMsg(`+${data.scraped} nye prosjekter, ${data.emailed} e-poster sendt`)
        if (data.scraped > 0) { setPage(0); await load() }
      }
    } catch {
      setScrapeMsg('Klarte ikke å nå skraperen')
    } finally {
      setScraping(false)
    }
  }

  const pages = Math.ceil(count / PAGE_SIZE)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">Prosjekter</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            {count > 0 ? `${count} prosjekter hentet fra produktfakta.no` : 'Ingen prosjekter ennå'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {scrapeMsg && (
            <span className={`text-sm ${scrapeMsg.startsWith('Feil') ? 'text-red-500' : 'text-slate-500'}`}>
              {scrapeMsg}
            </span>
          )}
          <button
            onClick={scrapeNow}
            disabled={scraping}
            className="bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
          >
            {scraping ? 'Skraper...' : '↻ Skrape nå'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-[1fr_150px_80px_110px_150px_36px] text-xs font-medium text-slate-400 uppercase tracking-wide px-5 py-3 border-b border-slate-100">
          <div>Tittel</div>
          <div>Sted</div>
          <div>Postnr.</div>
          <div>Verdi</div>
          <div>Prosjektstart</div>
          <div />
        </div>

        {loading ? (
          <div className="px-5 py-10 text-center text-slate-400 text-sm">Laster...</div>
        ) : projects.length === 0 ? (
          <div className="px-5 py-10 text-center text-slate-400 text-sm">Ingen prosjekter ennå.</div>
        ) : (
          projects.map((p, i) => (
            <div
              key={p.id}
              className={`grid grid-cols-[1fr_150px_80px_110px_150px_36px] items-start px-5 py-3.5 hover:bg-slate-50 transition-colors ${
                i < projects.length - 1 ? 'border-b border-slate-100' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="text-sm text-slate-700 font-medium truncate pr-4" title={p.title}>
                  {p.title}
                </div>
                {p.ventilation_firm && (
                  <div className="text-xs text-slate-400 truncate pr-4 mt-0.5" title={p.ventilation_firm}>
                    🌬 {p.ventilation_firm}
                  </div>
                )}
              </div>
              <div className="text-sm text-slate-500 truncate">{p.municipality ?? '–'}</div>
              <div className="text-sm font-mono text-slate-400">{p.postal_code ?? '–'}</div>
              <div className="text-sm text-slate-500">
                {p.estimated_value != null ? `${p.estimated_value} Mnok` : '–'}
              </div>
              <div className="text-sm text-slate-500">{p.construction_start ?? '–'}</div>
              <div>
                <a
                  href={p.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-300 hover:text-indigo-500 transition-colors text-base"
                  title="Åpne på produktfakta.no"
                >
                  ↗
                </a>
              </div>
            </div>
          ))
        )}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-5">
          <button
            disabled={page === 0}
            onClick={() => setPage(p => p - 1)}
            className="px-3 py-1.5 rounded-lg text-sm text-slate-500 hover:bg-white border border-transparent hover:border-slate-200 disabled:opacity-30 transition-colors cursor-pointer"
          >
            ← Forrige
          </button>
          <span className="text-sm text-slate-400">
            Side {page + 1} av {pages}
          </span>
          <button
            disabled={page >= pages - 1}
            onClick={() => setPage(p => p + 1)}
            className="px-3 py-1.5 rounded-lg text-sm text-slate-500 hover:bg-white border border-transparent hover:border-slate-200 disabled:opacity-30 transition-colors cursor-pointer"
          >
            Neste →
          </button>
        </div>
      )}
    </div>
  )
}
