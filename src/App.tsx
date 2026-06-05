import { useState } from 'react'
import ProjectsPage from './pages/ProjectsPage'
import SalespeopleePage from './pages/SalespeopleePage'
import PostalCodesPage from './pages/PostalCodesPage'
import EmailLogPage from './pages/EmailLogPage'

type Tab = 'projects' | 'salespeople' | 'postal' | 'email'

const tabs: { id: Tab; label: string }[] = [
  { id: 'projects', label: 'Prosjekter' },
  { id: 'salespeople', label: 'Selgere' },
  { id: 'postal', label: 'Postnummer' },
  { id: 'email', label: 'E-postlogg' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('projects')

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 flex items-center gap-6 h-14">
          <span className="font-semibold text-slate-800 tracking-tight shrink-0">
            ProsjektRadar
          </span>
          <div className="flex gap-1">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {tab === 'projects' && <ProjectsPage />}
        {tab === 'salespeople' && <SalespeopleePage />}
        {tab === 'postal' && <PostalCodesPage />}
        {tab === 'email' && <EmailLogPage />}
      </main>
    </div>
  )
}
