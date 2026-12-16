import { z } from 'zod'
import { extractResume, formats } from '@/lib/documents'
import { maxFileBytes, pdfPagesWithoutTextHeader } from '@/lib/evaluation-input'
import { errorReply, readBody, reply } from '@/lib/http'
import { hasSession, isCrossSite } from '@/lib/session'

export const runtime = 'nodejs'
export const maxDuration = 30

export async function POST(request: Request) {
  if (!(await hasSession())) return reply({ error: 'Sign in again to upload a resume.' }, 401)
  if (isCrossSite(request)) return reply({ error: 'Forbidden.' }, 403)
  const format = z.enum(formats).safeParse(new URL(request.url).searchParams.get('format'))
  if (!format.success || request.headers.get('content-type') !== 'application/octet-stream') {
    return reply({ error: 'Choose a PDF, DOCX, TXT, or JSON resume file.' }, 415)
  }
  try {
    const bytes = await readBody(request, maxFileBytes, 'Use a resume file of 3 MB or less.')
    const { text, pagesWithoutText } = await extractResume(bytes, format.data)
    const headers = pagesWithoutText.length ? { [pdfPagesWithoutTextHeader]: pagesWithoutText.join(', ') } : undefined
    return reply({ text }, 200, headers)
  } catch (error) {
    return errorReply(error, 'Could not read the resume.')
  }
}
