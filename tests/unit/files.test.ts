import assert from 'node:assert/strict'
import { test } from 'node:test'
import { downloadFile, readImportFile } from '../../src/domain/files'

test('file reads clear the input to allow retries and reject oversized files before reading', async () => {
  const input = { value: 'example.json', files: [new File(['{}'], 'example.json')] }
  assert.equal(await readImportFile({ target: input } as unknown as Event), '{}')
  assert.equal(input.value, '')
  const large = { value: 'large.json', files: [{ size: 5 * 1024 * 1024 + 1 }] }
  await assert.rejects(readImportFile({ target: large } as unknown as Event), /5 MB/)
  assert.equal(large.value, '')
  assert.equal(await readImportFile({ target: { files: [] } } as unknown as Event), null)
})

test('exports a downloadable blob and releases its URL', async t => {
  let clicked = false
  let removed = false
  let href: string | undefined
  let name: string | undefined
  const link = {
    set href(value: string) { href = value },
    set download(value: string) { name = value },
    click() { clicked = true },
    remove() { removed = true }
  }
  let release: (() => void) | undefined
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement(tag: string) { assert.equal(tag, 'a'); return link },
      body: { appendChild(child: unknown) { assert.equal(child, link) } }
    }
  })
  Object.defineProperty(globalThis, 'window', {
    configurable: true, value: { setTimeout(callback: () => void) { release = callback } }
  })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, 'window')
  })
  downloadFile('test', 'text/plain', 'report.txt')
  assert.ok(clicked && removed && href && release)
  assert.equal(name, 'report.txt')
  assert.equal(await (await fetch(href)).text(), 'test')
  release()
  await assert.rejects(fetch(href))
})
