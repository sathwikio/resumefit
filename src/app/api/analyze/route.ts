import { evaluate } from '@/lib/decisions'
import { evaluationInput, maxEvaluationBytes } from '@/lib/evaluation-input'
import { errorReply, readBody, reply } from '@/lib/http'
import { hasSession, isCrossSite } from '@/lib/session'

export const runtime = 'nodejs'
export const maxDuration = 60

let evaluating = false

export async function POST(request: Request) {
  if (!(await hasSession())) return reply({ error: 'Sign in again to run an evaluation.' }, 401)
  if (isCrossSite(request)) return reply({ error: 'Forbidden.' }, 403)
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) {
    return reply({ error: 'Expected JSON input.' }, 415)
  }

  let input: unknown
  try {
    const body = await readBody(request, maxEvaluationBytes, 'The evaluation input is too large.')
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body))
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return reply({ error: 'Invalid JSON input.' }, 400)
    return errorReply(error, 'Could not read the evaluation input.')
  }

  const validated = evaluationInput.safeParse(input)
  if (!validated.success) {
    const tooLong = validated.error.issues.find(({ code }) => code === 'custom')
    return reply({ error: tooLong?.message ?? 'Enter both the resume and the job description as text.' }, 400)
  }
  if (evaluating) return reply({ error: 'An evaluation is already running. Wait for it to finish.' }, 409)

  evaluating = true
  try {
    return reply(await evaluate(validated.data, { apiKey: process.env.OPENROUTER_API_KEY, model: process.env.OPENROUTER_MODEL }))
  } catch (error) {
    return errorReply(error, 'Could not complete the evaluation.')
  } finally {
    evaluating = false
  }
}
