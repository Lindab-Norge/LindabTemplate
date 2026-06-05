import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

interface EmailLog {
  id: string
  status: 'sent' | 'failed' | 'skipped'
  sent_at: string
  error_message: string | null
  pr_projects: { title: string; source_url: string }
  pr_salespeople: { name: string }
}

const statusStyle = {
  sent:    { label: 'Sendt',         cls: 'bg-green-50 text-green-700' },
  failed:  { label: 'Feilet',        cls: 'bg-red-50 text-red-600' },
  skipped: { label: 'Hoppet over',   cls: 'bg-slate-100 text-slate-500' },
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString('nb-NO', {
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function EmailLogPage() {
  const [logs, setLogs] = useState<EmailLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('pr_email_log')
      .select('id, status, sent_at, error_message, pr_projects(title, source_url), pr_salespeople(name)')
      .order('sent_at', { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setLogs((data ?? []) as unknown as EmailLog[])
        setLoading(false)
      })
  }, [])

  const sentCount = logs.filter(l => l.status === 'sent').length
  const failedCount = logs.filter(l => l.status === 'failed').length

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">E-postlogg</h1>
          <p className="text-slate-500 text-sm mt-0.5">Siste 100 varsler</p>
        </div>
        {!loading && logs.length > 0 && (
          <div className="flex gap-3 text-sm">
            <span className="bg-green-50 text-green-700 px-3 py-1 rounded-lg font-medium">
              {sentCount} sendt
            </span>
            {failedCount > 0 && (
              <span className="bg-red-50 text-red-600 px-3 py-1 rounded-lg font-medium">
                {failedCount} feilet
              </span>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-[1fr_180px_110px_130px] text-xs font-medium text-slate-400 uppercase tracking-wide px-5 py-3 border-b border-slate-100">
          <div>Prosjekt</div>
          <div>Selger</div>
          <div>Status</div>
          <div>Tid</div>
        </div>

        {loading ? (
          <div className="px-5 py-10 text-center text-slate-400 text-sm">Laster...</div>
        ) : logs.length === 0 ? (
          <div className="px-5 py-10 text-center text-slate-400 text-sm">
            Ingen e-poster sendt ennå.
          </div>
        ) : (
          logs.map((log, i) => {
            const s = statusStyle[log.status]
            return (
              <div
                key={log.id}
                className={`grid grid-cols-[1fr_180px_110px_130px] items-center px-5 py-3.5 ${
                  i < logs.length - 1 ? 'border-b border-slate-100' : ''
                }`}
              >
                <div className="text-sm text-slate-700 truncate pr-4">
                  <a
                    href={log.pr_projects.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-indigo-600 transition-colors"
                    title={log.pr_projects.title}
                  >
                    {log.pr_projects.title}
                  </a>
                </div>
                <div className="text-sm text-slate-500 truncate">{log.pr_salespeople.name}</div>
                <div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${s.cls}`}>
                    {s.label}
                  </span>
                  {log.error_message && (
                    <div className="text-xs text-red-400 mt-0.5 truncate" title={log.error_message}>
                      {log.error_message}
                    </div>
                  )}
                </div>
                <div className="text-xs text-slate-400">{fmt(log.sent_at)}</div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
