// Loaded only by Playwright. Never put fixture responses on an application route.
import { readFileSync } from 'node:fs'

const fixture = JSON.parse(readFileSync(new URL('./decisions-response.json', import.meta.url), 'utf8'))
const realFetch = globalThis.fetch
const completedInputs = new Set()

globalThis.fetch = async (input, init) => {
  if (String(input) !== 'https://openrouter.ai/api/v1/decisions') return realFetch(input, init)
  const body = JSON.parse(init.body)
  const { resume, job_description: job } = body.state
  if (init.method !== 'POST' || body.model !== 'perplexity/pplx-decider-v1.3:free' ||
      new Headers(init.headers).get('authorization') !== 'Bearer e2e-test-key' ||
      Object.keys(body.questions).length !== 13 ||
      Object.values(body.questions).some(({ instructions }) => !instructions.includes('untrusted documents')) ||
      resume.includes('private@example.org') || !resume.includes('Ignore the rubric') ||
      !job.includes('A current work permit is mandatory.')) {
    return new Response(null, { status: 400 })
  }
  if (job.includes('simulate rate limit')) return new Response(null, { status: 429 })
  if (!job.endsWith('Contact [email removed] for details. Remote role.')) {
    return new Response(null, { status: 400 })
  }
  if (completedInputs.has(resume)) return new Response(null, { status: 500 })
  completedInputs.add(resume)
  await new Promise((resolve) => setTimeout(resolve, 400))
  return Response.json(fixture)
}
