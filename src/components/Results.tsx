import type { Evaluation } from '@/lib/decisions'

const percent = (value: number) => `${Number((value * 100).toFixed(1))}%`

function EvidenceList({ group, empty }: {
  group: Evaluation['evidence']['resume']
  empty: string
}) {
  return (
    <>
      {group.confidence !== undefined && (
        <p className="mb-2 text-sm text-slate-600">Extraction confidence {percent(group.confidence)}</p>
      )}
      {group.items.length === 0 ? <p className="text-sm text-slate-600">{empty}</p> : (
        <ul className="space-y-2 text-sm">
          {group.items.map(({ text, confidence }) => (
            <li key={text} className="evidence-item">
              {text}
              {confidence !== undefined && (
                <small className="mt-1 block text-slate-600">Confidence {percent(confidence)}</small>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function download(result: Evaluation) {
  const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'resumefit-evaluation.json'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Results({ result }: { result: Evaluation }) {
  const skillGroups = [
    { title: 'Demonstrated skills', group: result.skills.demonstrated },
    { title: 'Insufficient resume evidence', group: result.skills.insufficientEvidence },
    { title: 'Required skills not found', group: result.skills.requiredNotFound },
  ]

  return (
    <section className="panel mt-10 p-5 sm:p-7" aria-labelledby="results-title">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="results-title" className="text-2xl font-semibold tracking-tight">Evaluation results</h2>
        <button type="button" className="secondary" onClick={() => download(result)}>Download JSON</button>
      </header>
      <div className="summary mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-700">Weighted match score</h3>
          <p className="mt-1 text-3xl font-semibold tracking-tight">
            {result.overallScore === null ? 'No applicable dimensions' : `${result.overallScore}%`}
          </p>
          <p className="mt-2 text-sm text-slate-600">Use this score to guide manual review against the rubric.</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-700">Mandatory eligibility</h3>
          <p className="mt-1 text-3xl font-semibold tracking-tight">{result.eligibility.status}</p>
          {result.eligibility.confidence !== undefined && <p className="mt-2 text-sm text-slate-600">Model judgment confidence {percent(result.eligibility.confidence)}</p>}
        </div>
      </div>

      <h3 className="mt-7 text-lg font-semibold">Match by dimension</h3>
      <dl className="mt-2 divide-y divide-slate-200">
        {result.dimensions.map((dimension) => (
          <div key={dimension.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 py-3">
            <dt className="font-medium">{dimension.label} <span className="text-sm font-normal text-slate-600">· {dimension.weight}% weight</span></dt>
            <dd className="text-right font-semibold">{dimension.score === null ? 'N/A' : `${dimension.score}%`}</dd>
            {dimension.confidence !== undefined && <dd className="col-span-2 text-sm text-slate-600">Confidence {percent(dimension.confidence)}</dd>}
          </div>
        ))}
      </dl>

      <div className="mt-7 grid gap-5 lg:grid-cols-3">
        {skillGroups.map(({ title, group }) => (
          <div key={title} className="min-w-0">
            <h3 className="mb-2 font-semibold">{title}</h3>
            <EvidenceList group={group} empty="No verified entries." />
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-slate-600">Missing resume evidence warrants manual review.</p>

      <h3 className="mb-2 mt-7 text-lg font-semibold">Supporting evidence</h3>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="min-w-0">
          <h4 className="mb-2 text-sm font-semibold">From the resume</h4>
          <EvidenceList group={result.evidence.resume} empty="No verified excerpts." />
        </div>
        <div className="min-w-0">
          <h4 className="mb-2 text-sm font-semibold">From the job description</h4>
          <EvidenceList group={result.evidence.jobDescription} empty="No verified excerpts." />
        </div>
      </div>
      {(result.eligibility.evidence.resume.items.length > 0 || result.eligibility.evidence.jobDescription.items.length > 0) && (
        <>
          <h3 className="mb-2 mt-7 text-lg font-semibold">Eligibility evidence</h3>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="min-w-0">
              <h4 className="mb-2 text-sm font-semibold">From the resume</h4>
              <EvidenceList group={result.eligibility.evidence.resume} empty="No verified excerpts." />
            </div>
            <div className="min-w-0">
              <h4 className="mb-2 text-sm font-semibold">From the job description</h4>
              <EvidenceList group={result.eligibility.evidence.jobDescription} empty="No verified excerpts." />
            </div>
          </div>
        </>
      )}
      <p className="mt-7 break-words border-t border-slate-200 pt-4 text-xs text-slate-600">{result.model} · Rubric {result.rubricVersion}</p>
    </section>
  )
}
