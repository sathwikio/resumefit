import { ZipFile } from 'yazl'

export const resume = 'Built TypeScript APIs. Exposure to Redis. Holds a current work permit.'
export const jobDescription = 'TypeScript, Redis and Kubernetes are required. Maintain APIs as an associate. A current work permit is mandatory.'

export function pdfFixture(...pages: string[]) {
  const pageRefs = pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageRefs}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  for (const [index, text] of pages.entries()) {
    const contents = text ? `BT /F1 12 Tf 72 720 Td (${text}) Tj ET` : ''
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${5 + index * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
      `<< /Length ${Buffer.byteLength(contents)} >>\nstream\n${contents}\nendstream`,
    )
  }
  let result = '%PDF-1.4\n'
  const offsets = ['0000000000 65535 f ']
  for (const [index, object] of objects.entries()) {
    offsets.push(`${String(Buffer.byteLength(result)).padStart(10, '0')} 00000 n `)
    result += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xref = Buffer.byteLength(result)
  result += `xref\n0 ${offsets.length}\n${offsets.join('\n')}\ntrailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(result)
}

export async function docxFixture(document = '<w:p><w:r><w:t>Experience</w:t></w:r></w:p><w:p><w:r><w:t>Built TypeScript APIs</w:t></w:r></w:p>') {
  const zip = new ZipFile()
  zip.addBuffer(Buffer.from('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'), '[Content_Types].xml')
  zip.addBuffer(Buffer.from(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${document}</w:body></w:document>`), 'word/document.xml')
  zip.end()
  const chunks: Buffer[] = []
  for await (const chunk of zip.outputStream) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  return Buffer.concat(chunks)
}
