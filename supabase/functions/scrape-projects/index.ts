import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const BASE_URL = 'https://www.produktfakta.no'

interface Project {
  source_id: string
  title: string
  description: string | null
  address: string | null
  postal_code: string | null
  municipality: string | null
  project_type: string | null
  estimated_value: number | null
  construction_start: string | null
  ventilation_firm: string | null
  source_url: string
  published_at: string | null
  raw_data: Record<string, unknown>
}

async function fetchPage(url: string, delayMs = 300): Promise<string> {
  await new Promise(r => setTimeout(r, delayMs))
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ProsjektRadar/1.0)' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res.text()
}

function parseDlPairs(html: string): Record<string, string> {
  const pairs: Record<string, string> = {}
  for (const m of html.matchAll(/<dt[^>]*>(.*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) {
    const key = m[1].replace(/<[^>]+>/g, '').trim().replace(/:$/, '')
    const value = m[2].replace(/<[^>]+>/g, '').trim()
    if (key) pairs[key] = value
  }
  return pairs
}

function parseEstimatedValue(str: string | null): number | null {
  if (!str) return null
  // Single value: "250 Mnok" → 250. Range: "15-30 Mnok" → null (stored in raw_data)
  const m = str.match(/^(\d+(?:[.,]\d+)?)\s*[Mm]nok/i)
  return m ? parseFloat(m[1].replace(',', '.')) : null
}

function parseProject(html: string, slug: string): Project {
  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : slug

  // First substantial paragraph as description
  let description: string | null = null
  for (const m of html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = m[1].replace(/<[^>]+>/g, '').trim()
    if (text.length > 40) { description = text; break }
  }

  // Postal code pattern: 4 digits followed by municipality name
  const postalMatch = html.match(/\b(\d{4})\s+([A-Za-zÆØÅæøå][A-Za-zÆØÅæøå\s\-]{1,40}?)(?=\s*<)/m)
  const postalCode = postalMatch?.[1] ?? null
  const municipality = postalMatch?.[2]?.trim() ?? null

  const dlPairs = parseDlPairs(html)

  const rawValue = dlPairs['Verdi(Milj.)'] ?? dlPairs['Verdi'] ?? null
  const estimatedValue = parseEstimatedValue(rawValue)

  const updatedStr = dlPairs['Ble oppdatert'] ?? null
  let publishedAt: string | null = null
  if (updatedStr) {
    const d = new Date(updatedStr)
    if (!isNaN(d.getTime())) publishedAt = d.toISOString()
  }

  return {
    source_id: slug,
    title,
    description,
    address: null,
    postal_code: postalCode,
    municipality,
    project_type: dlPairs['Type'] ?? dlPairs['Prosjekttype'] ?? null,
    estimated_value: estimatedValue,
    construction_start: dlPairs['Byggestart'] ?? dlPairs['Byggestart:'] ?? null,
    ventilation_firm: dlPairs['Ventilasjoninstallatør'] ?? dlPairs['RI Ventilasjon'] ?? null,
    source_url: `${BASE_URL}/${slug}/prosjekt.html`,
    published_at: publishedAt,
    raw_data: { dlPairs, rawValue },
  }
}

function buildEmailHtml(project: Project): string {
  const dlPairs = (project.raw_data.dlPairs ?? {}) as Record<string, string>

  // Prosjektdata fields — shown in order
  const prosjektdataKeys = [
    'Verdi(Milj.)',
    'Entr.form',
    'Bruttoverflate',
    'Byggestart',
    'Ferdig',
    'Byggetid',
    'Ble oppdatert',
  ]

  const prosjektdataRows = prosjektdataKeys
    .filter(k => dlPairs[k])
    .map(k => `
      <tr>
        <td style="padding:7px 10px;font-weight:600;width:42%;color:#555;border-bottom:1px solid #f0f0f0;">${k}</td>
        <td style="padding:7px 10px;color:#1a1a1a;border-bottom:1px solid #f0f0f0;">${dlPairs[k]}</td>
      </tr>`)
    .join('')

  // Ventilation firms
  const ventFirms = [dlPairs['Ventilasjoninstallatør'], dlPairs['RI Ventilasjon']]
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i) // deduplicate
    .join(', ')

  const locationRow = (project.municipality || project.postal_code)
    ? `<tr>
        <td style="padding:7px 10px;font-weight:600;width:42%;color:#555;border-bottom:1px solid #f0f0f0;">Sted</td>
        <td style="padding:7px 10px;color:#1a1a1a;border-bottom:1px solid #f0f0f0;">${[project.municipality, project.postal_code].filter(Boolean).join(' ')}</td>
      </tr>`
    : ''

  return `<!DOCTYPE html>
<html lang="no">
<head><meta charset="UTF-8"></head>
<body style="font-family:sans-serif;max-width:620px;margin:0 auto;padding:24px;color:#1a1a1a;">

  <h2 style="margin:0 0 8px;">${project.title}</h2>
  ${project.description ? `<p style="color:#555;margin:0 0 20px;line-height:1.5;">${project.description}</p>` : ''}

  ${ventFirms ? `
  <div style="background:#fff8e1;border:1px solid #ffe082;border-radius:6px;padding:12px 14px;margin-bottom:20px;">
    <span style="font-weight:700;color:#b45309;">🌬 Ventilasjonsmontør:</span>
    <span style="color:#1a1a1a;margin-left:6px;">${ventFirms}</span>
  </div>` : ''}

  <h3 style="font-size:13px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:.05em;margin:0 0 6px;">Prosjektdata</h3>
  <table style="border-collapse:collapse;width:100%;margin-bottom:24px;border:1px solid #e5e5e5;border-radius:6px;overflow:hidden;">
    ${locationRow}
    ${prosjektdataRows}
  </table>

  <p style="margin:0 0 24px;">
    <a href="${project.source_url}"
       style="background:#0057b8;color:white;padding:11px 22px;text-decoration:none;border-radius:5px;display:inline-block;font-weight:600;">
      Se prosjekt på produktfakta.no →
    </a>
  </p>

  <hr style="border:none;border-top:1px solid #e5e5e5;margin:0;">
  <p style="color:#aaa;font-size:11px;margin:12px 0 0;">ProsjektRadar — automatisk prosjektvarsling</p>

</body>
</html>`
}

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
  const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'ProsjektRadar <noreply@example.com>'
  const TO_EMAIL = Deno.env.get('TO_EMAIL')

  const results = { scraped: 0, emailed: 0, skipped: 0, errors: [] as string[] }

  try {
    // 1. Fetch listing page and extract project slugs
    const listingHtml = await fetchPage(`${BASE_URL}/prosjekt/`, 0)
    const slugs = [...new Set(
      [...listingHtml.matchAll(/href="\/([^"\/]+)\/prosjekt\.html"/g)].map(m => m[1])
    )]

    if (slugs.length === 0) {
      return new Response(JSON.stringify({ error: 'No project slugs found on listing page' }), {
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // 2. Skip slugs already in DB
    const { data: existing } = await supabase
      .from('pr_projects')
      .select('source_id')
      .in('source_id', slugs)

    const existingIds = new Set((existing ?? []).map((r: { source_id: string }) => r.source_id))
    const newSlugs = slugs.filter(s => !existingIds.has(s))
    results.skipped = slugs.length - newSlugs.length

    // 3. Process each new project
    for (const slug of newSlugs) {
      try {
        const html = await fetchPage(`${BASE_URL}/${slug}/prosjekt.html`)
        const project = parseProject(html, slug)

        const { data: inserted, error: insertError } = await supabase
          .from('pr_projects')
          .insert(project)
          .select()
          .single()

        if (insertError) {
          results.errors.push(`Insert ${slug}: ${insertError.message}`)
          continue
        }

        results.scraped++

        // 4. Resolve salespeople by postal code
        if (!TO_EMAIL || !RESEND_API_KEY || !inserted.postal_code) continue

        const { data: matches } = await supabase
          .rpc('resolve_salespeople', { p_postal_code: inserted.postal_code })

        if (!matches || matches.length === 0) continue

        const { data: salespeople } = await supabase
          .from('pr_salespeople')
          .select('id, name')
          .in('id', matches.map((m: { salesperson_id: string }) => m.salesperson_id))
          .eq('active', true)

        if (!salespeople || salespeople.length === 0) continue

        // 5. Send one email per salesperson, name in subject for Power Automate routing
        for (const salesperson of salespeople) {
          const parts = salesperson.name.trim().split(/\s+/)
          const shortName = parts.length >= 2
            ? `${parts[0]} ${parts[parts.length - 1][0]}`
            : parts[0]

          let emailStatus: 'sent' | 'failed' | 'skipped' = 'skipped'
          let resendMessageId: string | null = null
          let errorMessage: string | null = null

          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${RESEND_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: FROM_EMAIL,
              to: [TO_EMAIL],
              subject: `Nytt prosjekt: ${inserted.title} — ${shortName}`,
              html: buildEmailHtml(project),
            }),
          })

          if (emailRes.ok) {
            const data = await emailRes.json()
            emailStatus = 'sent'
            resendMessageId = data.id
            results.emailed++
          } else {
            const err = await emailRes.json()
            emailStatus = 'failed'
            errorMessage = JSON.stringify(err)
            results.errors.push(`Email ${slug} → ${shortName}: ${errorMessage}`)
          }

          // 6. Log result per salesperson
          await supabase.from('pr_email_log').insert({
            project_id: inserted.id,
            salesperson_id: salesperson.id,
            status: emailStatus,
            resend_message_id: resendMessageId,
            error_message: errorMessage,
          })
        }

      } catch (err) {
        results.errors.push(`${slug}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }

  return new Response(JSON.stringify(results), {
    headers: { 'Content-Type': 'application/json' },
  })
})
