import { z } from 'zod'

export const maxFileBytes = 3_000_000
export const pdfPagesWithoutTextHeader = 'X-ResumeFit-PDF-Pages-Without-Text'
export const maxEvaluationCharacters = 100_000
export const maxEvaluationBytes = 650_000

export const evaluationInput = z.strictObject({
  resume: z.string().trim().min(1),
  job_description: z.string().trim().min(1),
}).refine(
  ({ resume, job_description }) => resume.length + job_description.length <= maxEvaluationCharacters,
  { message: 'The resume and job description together must be 100,000 characters or fewer.' },
)

export function normalizeText(value: string) {
  return value.replace(/\s+/gu, ' ').trim().toLowerCase()
}

function removeContactDetails(value: string) {
  return value
    .replace(/^[ \t]*(?:(?:full |candidate )?name|e-?mail|phone|mobile|telephone|address|mailing address|home address|date of birth|dob|linkedin|contact)\s*:[^\r\n]*/gim, '')
    .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu, '[email removed]')
    .replace(/\b(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/[^\s|;,<>]+/gi, '[profile removed]')
    .replace(/(?<![\w-])(?:\+\d{1,3}[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}(?!\w)/g, '[phone removed]')
    .replace(/^[ \t]*\d{1,6}[ \t]+[^\r\n,]{1,65}\b(?:st(?:reet)?|ave(?:nue)?|rd|road|blvd|boulevard|ln|lane|dr(?:ive)?|court|ct|way)\b\.?[^\r\n]*/gim, '[address removed]')
    .trim()
}

export function prepareEvaluationState(input: z.infer<typeof evaluationInput>) {
  return {
    resume: removeContactDetails(input.resume.trim()),
    job_description: removeContactDetails(input.job_description.trim()),
  }
}
