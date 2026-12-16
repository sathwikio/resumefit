'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Evaluation } from '@/lib/decisions'
import { maxEvaluationCharacters, maxFileBytes } from '@/lib/evaluation-input'
import Results from './Results'

function Spinner() {
  return <span aria-hidden="true" className="spinner motion-safe:animate-spin" />
}

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) throw new Error(body?.error ?? fallback)
  return body
}

export default function Workspace() {
  const [resume, setResume] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [filename, setFilename] = useState('')
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState<'upload' | 'evaluation' | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [evaluationError, setEvaluationError] = useState('')
  const [result, setResult] = useState<Evaluation | null>(null)
  const pending = useRef(false)
  const dragDepth = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const textLength = resume.trim().length + jobDescription.trim().length
  const tooLong = textLength > maxEvaluationCharacters

  async function upload(files: FileList | null) {
    if (!files?.length || pending.current) return
    setUploadError('')
    if (files.length !== 1) {
      setUploadError('Upload one resume at a time.')
      return
    }
    const file = files[0]
    const format = file.name.split('.').pop()?.toLowerCase()
    if (!format || !['pdf', 'docx', 'txt', 'json'].includes(format)) {
      setUploadError('Choose a PDF, DOCX, TXT, or JSON resume file.')
      return
    }
    if (file.size > maxFileBytes || file.size === 0) {
      setUploadError(file.size ? 'Use a resume file of 3 MB or less.' : 'The file is empty.')
      return
    }
    pending.current = true
    setBusy('upload')
    try {
      const response = await fetch(`/api/extract?format=${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      })
      const { text } = await readResponse<{ text: string }>(response, 'Could not read the file.')
      setResume(text)
      setFilename(file.name)
      setResult(null)
      setEvaluationError('')
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not upload the file.')
    } finally {
      pending.current = false
      setBusy(null)
    }
  }

  async function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    setEvaluationError('')
    if (!resume.trim() || !jobDescription.trim()) {
      setEvaluationError('Enter both the resume and the job description.')
      return
    }
    if (tooLong) {
      setEvaluationError('Use 100,000 characters or fewer across both documents.')
      return
    }
    pending.current = true
    setBusy('evaluation')
    setResult(null)
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume, job_description: jobDescription }),
      })
      const evaluation = await readResponse<Evaluation>(response, 'Could not complete the evaluation.')
      setResult(evaluation)
    } catch (error) {
      setEvaluationError(error instanceof Error ? error.message : 'Could not complete the evaluation.')
    } finally {
      pending.current = false
      setBusy(null)
    }
  }

  return (
    <main className="site-width py-9 sm:py-14">
      <div className="intro">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Evaluate your resume</h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600">
          Compare your resume with a job description and review the evidence behind each match.
        </p>
      </div>

      <form onSubmit={analyze} className="mt-8" aria-busy={Boolean(busy)}>
        <div className="grid items-stretch gap-5 md:grid-cols-2">
          <section className="panel flex min-w-0 flex-col p-5 sm:p-6" aria-labelledby="resume-heading">
            <h2 id="resume-heading" className="text-xl font-semibold tracking-tight">Resume</h2>
            <p id="resume-help" className="mt-1 text-sm text-slate-600">Upload a file or paste your resume below.</p>
            <div
              className={`drop-zone mt-5 ${dragging ? 'drop-zone-active' : ''}`}
              onDragEnter={(event) => { event.preventDefault(); dragDepth.current += 1; setDragging(true) }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => { event.preventDefault(); dragDepth.current -= 1; if (dragDepth.current <= 0) setDragging(false) }}
              onDrop={(event) => {
                event.preventDefault()
                dragDepth.current = 0
                setDragging(false)
                void upload(event.dataTransfer.files)
              }}
            >
              <input ref={fileInput} className="sr-only" tabIndex={-1} type="file"
                aria-label="Upload resume file" accept=".pdf,.docx,.txt,.json" disabled={Boolean(busy)}
                onChange={(event) => { void upload(event.target.files); event.target.value = '' }} />
              <span aria-hidden="true" className="upload-symbol">↑</span>
              <div className="min-w-0">
                <button className="upload-button" type="button" disabled={Boolean(busy)} onClick={() => fileInput.current?.click()}>
                  Choose a file
                </button>
                <span className="text-sm text-slate-600"> or drop it here</span>
                <p className="mt-1 text-xs text-slate-600">PDF, DOCX, TXT, or JSON · Up to 3 MB</p>
              </div>
            </div>
            <div role="status" className="mt-2 break-words text-sm text-slate-600">
              {busy === 'upload' ? <span className="inline-flex items-center gap-2"><Spinner /> Extracting text…</span> : filename}
            </div>
            {uploadError && <p role="alert" className="error mt-2">{uploadError}</p>}
            <label htmlFor="resume" className="mb-2 mt-4 text-sm font-semibold">Resume text</label>
            <textarea id="resume" className="field min-h-52 flex-1" value={resume} readOnly={Boolean(busy)}
              aria-describedby="resume-help" placeholder="Paste your resume or edit the text from your file…"
              onChange={(event) => { setResume(event.target.value); setResult(null) }} />
          </section>

          <section className="panel flex min-w-0 flex-col p-5 sm:p-6" aria-labelledby="job-heading">
            <h2 id="job-heading" className="text-xl font-semibold tracking-tight">Job description</h2>
            <p id="job-help" className="mt-1 text-sm text-slate-600">Include responsibilities, requirements, and preferred qualifications.</p>
            <label htmlFor="job" className="sr-only">Job description text</label>
            <textarea id="job" className="field mt-5 min-h-60 flex-1" value={jobDescription} readOnly={Boolean(busy)}
              aria-describedby="job-help" placeholder="Paste the job description here…"
              onChange={(event) => { setJobDescription(event.target.value); setResult(null) }} />
          </section>
        </div>
        <div className="actions mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl text-sm leading-relaxed text-slate-600">
            <p>Evaluation sends both texts to OpenRouter. Review and remove any sensitive details before running.</p>
            {tooLong && <p role="alert" className="error mt-2">Use 100,000 characters or fewer across both documents.</p>}
            {evaluationError && <p role="alert" className="error mt-2">{evaluationError}</p>}
          </div>
          <button className="primary shrink-0" type="submit" disabled={Boolean(busy) || tooLong}>
            {busy === 'evaluation' ? <><Spinner /> Running evaluation…</> : <>Run Evaluation <span aria-hidden="true">→</span></>}
          </button>
        </div>
        <p className="sr-only" role="status">{busy === 'evaluation' ? 'Evaluation in progress.' : result ? 'Evaluation complete.' : ''}</p>
      </form>
      {result && <Results result={result} />}
    </main>
  )
}
