import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import Modal from '../components/Modal'

interface PostalRegion {
  id: string
  prefix: string
  salesperson_id: string
  pr_salespeople: { name: string }
}

interface Salesperson {
  id: string
  name: string
}

export default function PostalCodesPage() {
  const [regions, setRegions] = useState<PostalRegion[]>([])
  const [salespeople, setSalespeople] = useState<Salesperson[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [prefix, setPrefix] = useState('')
  const [salespersonId, setSalespersonId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const [{ data: regs }, { data: sp }] = await Promise.all([
      supabase
        .from('pr_postal_code_regions')
        .select('id, prefix, salesperson_id, pr_salespeople(name)')
        .order('prefix'),
      supabase
        .from('pr_salespeople')
        .select('id, name')
        .eq('active', true)
        .order('name'),
    ])
    setRegions((regs ?? []) as PostalRegion[])
    setSalespeople(sp ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function openModal() {
    setPrefix('')
    setSalespersonId(salespeople[0]?.id ?? '')
    setError(null)
    setShowModal(true)
  }

  async function save() {
    if (!/^\d{1,4}$/.test(prefix)) {
      setError('Prefiks må være 1–4 siffer')
      return
    }
    if (!salespersonId) {
      setError('Velg en selger')
      return
    }
    setSaving(true)
    setError(null)
    const { error: err } = await supabase
      .from('pr_postal_code_regions')
      .insert({ prefix, salesperson_id: salespersonId })
    if (err) {
      setError(err.message.includes('unique') ? `Prefiks ${prefix} er allerede lagt til for denne selgeren` : err.message)
      setSaving(false)
      return
    }
    await load()
    setSaving(false)
    setShowModal(false)
  }

  async function deleteRegion(id: string, p: string) {
    if (!confirm(`Slett prefiks ${p}?`)) return
    await supabase.from('pr_postal_code_regions').delete().eq('id', id)
    await load()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">Postnummer</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Postnummerprefikser rutes til riktig selger — lengste prefiks vinner
          </p>
        </div>
        <button
          onClick={openModal}
          disabled={salespeople.length === 0}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
        >
          + Legg til prefiks
        </button>
      </div>

      {salespeople.length === 0 && !loading && (
        <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl px-4 py-3 text-sm mb-4">
          Legg til selgere først før du kan opprette postnummerprefikser.
        </div>
      )}

      {loading ? (
        <p className="text-slate-400 text-sm">Laster...</p>
      ) : regions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400 text-sm">
          Ingen prefikser ennå. Legg til det første.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="grid grid-cols-[100px_1fr_48px] text-xs font-medium text-slate-400 uppercase tracking-wide px-5 py-3 border-b border-slate-100">
            <div>Prefiks</div>
            <div>Selger</div>
            <div />
          </div>
          {regions.map((r, i) => (
            <div
              key={r.id}
              className={`grid grid-cols-[100px_1fr_48px] items-center px-5 py-3.5 ${
                i < regions.length - 1 ? 'border-b border-slate-100' : ''
              }`}
            >
              <div className="font-mono text-sm font-semibold text-slate-700">{r.prefix}</div>
              <div className="text-sm text-slate-600">{r.pr_salespeople.name}</div>
              <div className="text-right">
                <button
                  onClick={() => deleteRegion(r.id, r.prefix)}
                  className="text-slate-300 hover:text-red-400 transition-colors text-xl leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <Modal title="Legg til postnummerprefiks" onClose={() => setShowModal(false)}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Prefiks</label>
              <input
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400 transition"
                placeholder="f.eks. 06"
                maxLength={4}
                value={prefix}
                onChange={e => setPrefix(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
              <p className="text-xs text-slate-400 mt-1.5">
                1–4 siffer. Eksempel: «06» dekker alle postnummer 0600–0699.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Selger</label>
              <select
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition bg-white"
                value={salespersonId}
                onChange={e => setSalespersonId(e.target.value)}
              >
                {salespeople.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <div className="flex gap-3 pt-1">
              <button
                onClick={save}
                disabled={saving}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
              >
                {saving ? 'Lagrer...' : 'Legg til'}
              </button>
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
              >
                Avbryt
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
