export const rubricVersion = '1.0.0'

export const levels = {
  no_match: 0,
  weak: 1,
  partial: 2,
  strong: 3,
  complete: 4,
} as const

export const criteria = {
  no_match: 'No match. No resume evidence aligns with this dimension.',
  weak: 'Weak match. A small amount of indirect or limited evidence aligns.',
  partial: 'Partial match. Some important expectations have supporting evidence.',
  strong: 'Strong match. Most important expectations have clear supporting evidence.',
  complete: 'Complete match. All substantive expectations have clear supporting evidence.',
  not_applicable: 'The job description contains no expectation for this dimension. Missing resume evidence never makes a dimension non-applicable.',
}

export const dimensions = [
  { id: 'technical_skills', label: 'Required technical skills', weight: 35, description: 'Explicitly required technical skills, tools and methods.' },
  { id: 'experience', label: 'Relevant experience', weight: 25, description: 'Relevant work, projects, domains and years of experience requested.' },
  { id: 'responsibilities', label: 'Role responsibilities', weight: 20, description: 'What the job expects the candidate to do or own.' },
  { id: 'seniority', label: 'Seniority', weight: 10, description: 'Level, scope, autonomy and leadership expected for the role.' },
  { id: 'preferred', label: 'Preferred qualifications', weight: 10, description: 'Explicitly preferred, desirable or optional qualifications.' },
] as const

export function weightedScore(scores: ReadonlyArray<{ score: number | null; weight: number }>) {
  let points = 0
  let weights = 0
  for (const { score, weight } of scores) {
    if (score === null) continue
    points += score * weight
    weights += weight
  }
  return weights ? Math.round(100 * points / weights) / 100 : null
}
