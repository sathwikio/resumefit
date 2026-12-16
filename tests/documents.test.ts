import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractResume } from '../src/lib/documents'
import { maxFileBytes } from '../src/lib/evaluation-input'
import { docxFixture, pdfFixture } from './fixtures'

test('extracts text PDF and preserves DOCX paragraphs', async () => {
  assert.equal((await extractResume(pdfFixture('Built TypeScript APIs'), 'pdf')).text, 'Built TypeScript APIs')
  assert.equal((await extractResume(await docxFixture(), 'docx')).text, 'Experience\nBuilt TypeScript APIs')
})

test('reports PDF page numbers without extractable text and keeps the remaining text', async () => {
  assert.deepEqual(await extractResume(pdfFixture('', 'Built TypeScript APIs', '   ', 'Maintained Redis'), 'pdf'), {
    text: 'Built TypeScript APIs\n\nMaintained Redis',
    pagesWithoutText: [1, 3],
  })
  assert.deepEqual((await extractResume(pdfFixture('Built TypeScript APIs'), 'pdf')).pagesWithoutText, [])
})

test('extracts structured JSON and UTF text', async () => {
  assert.equal((await extractResume(Buffer.from('\ufeffExperience\r\nDéveloppé des API'), 'txt')).text, 'Experience\nDéveloppé des API')
  const data = { experience: [{ title: 'Developer', skills: ['TypeScript'] }] }
  assert.deepEqual(JSON.parse((await extractResume(Buffer.from(JSON.stringify(data)), 'json')).text), data)
  assert.equal((await extractResume(Buffer.from('"Built APIs"'), 'json')).text, 'Built APIs')
})

test('rejects unreadable, unsupported, empty, and oversized document content', async () => {
  await assert.rejects(extractResume(Buffer.alloc(0), 'txt'), /empty/)
  await assert.rejects(extractResume(Buffer.alloc(maxFileBytes + 1), 'txt'), /3 MB/)
  await assert.rejects(extractResume(Buffer.from('x'.repeat(100_001)), 'txt'), /100,000/)
  await assert.rejects(extractResume(Buffer.from([0xc3, 0x28]), 'txt'), /invalid/)
  await assert.rejects(extractResume(Buffer.from('{bad json}'), 'json'), /invalid/)
  await assert.rejects(extractResume(Buffer.from('{"resume":"  "}'), 'json'), /no readable/)
  await assert.rejects(extractResume(pdfFixture(''), 'pdf'), /text-based PDF/)
  await assert.rejects(extractResume(pdfFixture('Built APIs'), 'txt'), /invalid/)
  await assert.rejects(extractResume(Buffer.from('%PDF-broken'), 'pdf'), /invalid/)
  await assert.rejects(extractResume(Buffer.from('broken archive'), 'docx'), /invalid/)
  await assert.rejects(extractResume(await docxFixture('<w:p>'), 'docx'), /invalid/)
})
