import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import Modal from '../components/Modal'

interface Salesperson {
  id: string
  name: string
  email: string
  phone: string | null
  region_name: string | null
  active: boolean
}

interface PostalRegion {
  id: string
  prefix: string
  salesperson_id: string
}

type FormData = { name: string; email: string; phone: string; region_name: string }
const emptyForm: FormData = { name: '', email: '', phone: '', region_name: '' }

export default function SalespeopleePage() {
  const [people, setPeople] = useState<Salesperson[]>([])
  const [regions, setRegions] = useState<PostalRegion[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<'add' | { edit: Salesperson } | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Per-card prefix input state: salespersonId → current input value
  const [prefixInputs, setPrefixInputs] = useState<Record<string, string>>({})
  const [prefixErrors, setPrefixErrors] = useState<Record<string, string>>({})

  async function load() {
    const [{ data: sp }, { data: regs }] = await Promise.all([
      supabase.from('pr_salespeople').select('id, name, email, phone, region_name, active').order('name'),
      supabase.from('pr_postal_code_regions').select('id, prefix, salesperson_id').order('prefix'),
    ])
    setPeople(sp ?? [])
    setRegions(regs ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function openAdd() {
    setForm(emptyForm)
    setError(null)
    setModal('add')
  }

  function openEdit(p: Salesperson) {
    setForm({ name: p.name, email: p.email, phone: p.phone ?? '', region_name: p.region_name ?? '' })
    setError(null)
    setModal({ edit: p })
  }

  async function save() {
    if (!form.name.trim() || !form.email.trim()) {
      setError('Navn og e-post er påkrevd')
      return
    }
    setSaving(true)
    setError(null)
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      region_name: form.region_name.trim() || null,
    }

    if (modal === 'add') {
      const { error: err } = await supabase.from('pr_salespeople').insert(payload)
      if (err) { setError(err.message); setSaving(false); return }
    } else if (modal && 'edit' in modal) {
      const { error: err } = await supabase.from('pr_salespeople').update(payload).eq('id', modal.edit.id)
      if (err) { setError(err.message); setSaving(false); return }
    }

    await load()
    setSaving(false)
    setModal(null)
  }

  async function deletePerson(id: string, name: string) {
    if (!confirm(`Slett ${name}?`)) return
    await supabase.from('pr_salespeople').delete().eq('id', id)
    await load()
  }

  async function toggleActive(p: Salesperson) {
    await supabase.from('pr_salespeople').update({ active: !p.active }).eq('id', p.id)
    await load()
  }

  async function addPrefix(salespersonId: string) {
    const prefix = (prefixInputs[salespersonId] ?? '').trim()
    if (!/^\d{1,4}$/.test(prefix)) {
      setPrefixErrors(e => ({ ...e, [salespersonId]: 'Må være 1–4 siffer' }))
      return
    }
    setPrefixErrors(e => ({ ...e, [salespersonId]: '' }))
    const { error: err } = await supabase
      .from('pr_postal_code_regions')
      .insert({ prefix, salesperson_id: salespersonId })
    if (err) {
      setPrefixErrors(e => ({
        ...e,
        [salespersonId]: err.message.includes('unique') ? `${prefix} er allerede lagt til` : err.message,
      }))
      return
    }
    setPrefixInputs(v => ({ ...v, [salespersonId]: '' }))
    await load()
  }

  async function deletePrefix(id: string) {
    await supabase.from('pr_postal_code_regions').delete().eq('id', id)
    await load()
  }

  const field = (label: string, key: keyof FormData, opts?: { type?: string; placeholder?: string }) => (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <input
        type={opts?.type ?? 'text'}
        placeholder={opts?.placeholder}
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition"
        value={form[key]}
        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
      />
    </div>
  )

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">Selgere</h1>
          <p className="text-slate-500 text-sm mt-0.5">Administrer Lindab-selgere og postnummerområder</p>
        </div>
        <button
          onClick={openAdd}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
        >
          + Legg til selger
        </button>
      </div>

      {loading ? (
        <p className="text-slate-400 text-sm">Laster...</p>
      ) : people.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400 text-sm">
          Ingen selgere ennå. Legg til den første.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {people.map(p => {
            const myRegions = regions.filter(r => r.salesperson_id === p.id)
            const prefixInput = prefixInputs[p.id] ?? ''
            const prefixError = prefixErrors[p.id] ?? ''

            return (
              <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="font-medium text-slate-800">{p.name}</div>
                    {p.region_name && (
                      <div className="text-xs text-slate-400 mt-0.5">{p.region_name}</div>
                    )}
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ml-2 ${
                    p.active ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {p.active ? 'Aktiv' : 'Inaktiv'}
                  </span>
                </div>

                {/* Contact */}
                <div className="space-y-1 text-sm text-slate-500">
                  <div className="truncate">{p.email}</div>
                  {p.phone && <div>{p.phone}</div>}
                </div>

                {/* Postal code prefixes */}
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">
                    Postnummerprefikser
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-2 min-h-[24px]">
                    {myRegions.length === 0 ? (
                      <span className="text-xs text-slate-300 italic">Ingen ennå</span>
                    ) : (
                      myRegions.map(r => (
                        <span
                          key={r.id}
                          className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs font-mono px-2 py-0.5 rounded-md"
                        >
                          {r.prefix}
                          <button
                            onClick={() => deletePrefix(r.id)}
                            className="text-indigo-400 hover:text-red-500 transition-colors leading-none cursor-pointer"
                            title="Fjern"
                          >
                            ×
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      className="flex-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400 transition"
                      placeholder="f.eks. 06"
                      maxLength={4}
                      value={prefixInput}
                      onChange={e => {
                        setPrefixInputs(v => ({ ...v, [p.id]: e.target.value.replace(/\D/g, '') }))
                        setPrefixErrors(err => ({ ...err, [p.id]: '' }))
                      }}
                      onKeyDown={e => { if (e.key === 'Enter') addPrefix(p.id) }}
                    />
                    <button
                      onClick={() => addPrefix(p.id)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      + Legg til
                    </button>
                  </div>
                  {prefixError && (
                    <p className="text-red-500 text-xs mt-1">{prefixError}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 pt-4 mt-4 border-t border-slate-100 text-xs font-medium">
                  <button
                    onClick={() => openEdit(p)}
                    className="text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    Rediger
                  </button>
                  <button
                    onClick={() => toggleActive(p)}
                    className="text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    {p.active ? 'Deaktiver' : 'Aktiver'}
                  </button>
                  <button
                    onClick={() => deletePerson(p.id, p.name)}
                    className="text-red-400 hover:text-red-600 transition-colors ml-auto cursor-pointer"
                  >
                    Slett
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modal && (
        <Modal
          title={modal === 'add' ? 'Legg til selger' : 'Rediger selger'}
          onClose={() => setModal(null)}
        >
          <div className="space-y-4">
            {field('Navn *', 'name')}
            {field('E-post *', 'email', { type: 'email' })}
            {field('Telefon', 'phone', { type: 'tel' })}
            {field('Region', 'region_name', { placeholder: 'f.eks. Østlandet' })}
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <div className="flex gap-3 pt-1">
              <button
                onClick={save}
                disabled={saving}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
              >
                {saving ? 'Lagrer...' : 'Lagre'}
              </button>
              <button
                onClick={() => setModal(null)}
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
