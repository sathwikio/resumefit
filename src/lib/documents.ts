import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { SaxesParser } from 'saxes'
import { fromBufferPromise } from 'yauzl'
import { maxEvaluationCharacters, maxFileBytes } from './evaluation-input'
import { RequestError } from './http'

export const formats = ['pdf', 'docx', 'txt', 'json'] as const
type Format = typeof formats[number]
const wordNamespaces = new Set([
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  'http://purl.oclc.org/ooxml/wordprocessingml/main',
])

function unicode(bytes: Uint8Array) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
  return new TextDecoder(encoding, { fatal: true }).decode(bytes)
}

function fromJson(text: string) {
  const value: unknown = JSON.parse(text)
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  const pending: unknown[] = [value]
  while (pending.length) {
    const item = pending.pop()
    if (typeof item === 'string' && /[\p{L}\p{N}]/u.test(item)) return JSON.stringify(value, null, 2)
    if (item && typeof item === 'object') for (const entry of Object.values(item)) pending.push(entry)
  }
  return ''
}

function fromWordXml(xml: string, root: string) {
  const parser = new SaxesParser({ xmlns: true })
  const output: string[] = []
  let depth = 0
  let textDepth = 0
  let validRoot = false

  parser.on('doctype', () => { throw new Error('Unexpected DOCTYPE') })
  parser.on('opentag', (tag) => {
    depth += 1
    if (depth === 1) validRoot = tag.local === root && wordNamespaces.has(tag.uri)
    if (!wordNamespaces.has(tag.uri)) return
    if (tag.local === 't') textDepth = depth
    if (tag.local === 'tab') output.push('\t')
    if (tag.local === 'br' || tag.local === 'cr') output.push('\n')
  })
  parser.on('text', (text) => { if (textDepth === depth) output.push(text) })
  parser.on('cdata', (text) => { if (textDepth === depth) output.push(text) })
  parser.on('closetag', (tag) => {
    if (wordNamespaces.has(tag.uri) && tag.local === 'p') output.push('\n')
    if (textDepth === depth) textDepth = 0
    depth -= 1
  })
  parser.write(xml).close()
  if (!validRoot) throw new Error('Unexpected Word XML root')
  return output.join('').trim()
}

async function fromDocx(bytes: Buffer) {
  const zip = await fromBufferPromise(bytes, { lazyEntries: true, validateEntrySizes: true, autoClose: false })
  const parts = new Map<string, string>()
  let expandedBytes = 0
  const maxExpandedBytes = 8_000_000
  try {
    if (zip.entryCount > 2048) throw new Error('Too many archive entries')
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName
      const root = name === 'word/document.xml' ? 'document'
        : /^word\/header\d*\.xml$/.test(name) ? 'hdr'
        : /^word\/footer\d*\.xml$/.test(name) ? 'ftr' : null
      if (!root && name !== '[Content_Types].xml') continue
      if (parts.has(name) || entry.uncompressedSize > maxExpandedBytes - expandedBytes) {
        throw new Error('Invalid archive size or duplicate Word XML')
      }
      const chunks: Buffer[] = []
      for await (const chunk of await zip.openReadStreamPromise(entry)) {
        expandedBytes += chunk.length
        if (expandedBytes > maxExpandedBytes) throw new Error('Expanded archive limit exceeded')
        chunks.push(chunk)
      }
      const xml = unicode(Buffer.concat(chunks))
      if (!root) {
        const parser = new SaxesParser({ xmlns: true })
        let valid = false
        parser.on('doctype', () => { throw new Error('Unexpected DOCTYPE') })
        parser.on('opentag', (tag) => {
          if (tag.local === 'Override' && Object.values(tag.attributes).some((attribute) =>
            attribute.local === 'ContentType' && attribute.value === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
          )) valid = true
        })
        parser.write(xml).close()
        if (!valid) throw new Error('Missing Word document content type')
        parts.set(name, '')
      } else {
        parts.set(name, fromWordXml(xml, root))
      }
    }
  } finally {
    zip.close()
  }
  if (!parts.has('[Content_Types].xml') || !parts.has('word/document.xml')) throw new Error('Missing DOCX parts')
  const headers = [...parts].filter(([name]) => name.startsWith('word/header')).map(([, text]) => text)
  const footers = [...parts].filter(([name]) => name.startsWith('word/footer')).map(([, text]) => text)
  return [...new Set([...headers, parts.get('word/document.xml')!, ...footers])].filter(Boolean).join('\n\n')
}

async function fromPdf(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString() !== '%PDF-' || !/%%EOF\s*$/.test(bytes.subarray(-1024).toString())) {
    throw new Error('Invalid PDF markers')
  }
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const requireFromApp = createRequire(join(process.cwd(), 'package.json'))
  const pdfjsDir = dirname(requireFromApp.resolve('pdfjs-dist/package.json'))
  const task = getDocument({
    data: new Uint8Array(bytes),
    stopAtErrors: true,
    useSystemFonts: false,
    cMapUrl: join(pdfjsDir, 'cmaps') + '/',
    cMapPacked: true,
    standardFontDataUrl: join(pdfjsDir, 'standard_fonts') + '/',
    useWorkerFetch: false,
    useWasm: false,
    verbosity: 0,
  })
  try {
    const pdf = await task.promise
    if (pdf.numPages > 200) throw new RequestError('PDFs may contain up to 200 pages.', 422)
    const pages: string[] = []
    const pagesWithoutText: number[] = []
    let length = 0
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const { items } = await page.getTextContent()
      const text = items.flatMap((item) => 'str' in item ? [item.str, item.hasEOL ? '\n' : ' '] : []).join('')
        .replace(/[ \t]+\n/g, '\n').trim()
      length += text.length
      if (length > maxEvaluationCharacters) throw tooLong()
      if (text) pages.push(text)
      else pagesWithoutText.push(pageNumber)
      page.cleanup()
    }
    return { text: pages.join('\n\n'), pagesWithoutText }
  } finally {
    await task.destroy()
  }
}

function tooLong() {
  return new RequestError('The extracted resume exceeds 100,000 characters. Use a shorter resume.', 422)
}

export async function extractResume(bytes: Buffer, format: Format) {
  if (!bytes.length) throw new RequestError('The file is empty.', 422)
  if (bytes.length > maxFileBytes) throw new RequestError('Use a resume file of 3 MB or less.', 413)
  let text: string
  let pagesWithoutText: number[] = []
  try {
    switch (format) {
      case 'pdf': {
        const pdf = await fromPdf(bytes)
        text = pdf.text
        pagesWithoutText = pdf.pagesWithoutText
        break
      }
      case 'docx': text = await fromDocx(bytes); break
      case 'json': text = fromJson(unicode(bytes)); break
      case 'txt':
        text = unicode(bytes)
        if (/^(?:%PDF-|PK\x03\x04)/.test(text) || /[\u0000-\u0008\u000e-\u001f\u007f]/.test(text)) {
          throw new Error('Binary content in text file')
        }
        break
    }
  } catch (error) {
    if (error instanceof RequestError) throw error
    throw new RequestError(`This ${format.toUpperCase()} file is invalid or unreadable.`, 422)
  }
  text = text.replace(/\r\n?/g, '\n').trim()
  if (!/[\p{L}\p{N}]/u.test(text)) {
    const hint = format === 'pdf' ? ' Upload a text-based PDF or paste the resume text.' : ''
    throw new RequestError(`The file contains no readable resume text.${hint}`, 422)
  }
  if (text.length > maxEvaluationCharacters) throw tooLong()
  return { text, pagesWithoutText }
}
