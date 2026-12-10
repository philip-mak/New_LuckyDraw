import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCsv, participantsFromCsv, prizesFromCsv, serializeCsv } from '../../src/domain/csv'

test('CSV import handles BOM, CRLF, aliases, quoted commas, escaped quotes and multiline fields', () => {
  const rows = participantsFromCsv('\uFEFF姓名,部門\r\n"張,三","活動 ""第一組""\r\n第二行"\r\n')
  assert.equal(rows[0].name, '張,三')
  assert.equal(rows[0].group, '活動 "第一組"\r\n第二行')
  assert.deepEqual(prizesFromCsv('name,quantity,order\n獎品,2,0', 5),
    [{ title: '獎品', quantity: 2, order: 0, description: undefined }])
  assert.equal(prizesFromCsv('title\nPrize', 12)[0].order, 12)
})

test('CSV rejects malformed or partial rows and refuses to coerce an invalid quantity', () => {
  assert.throws(() => parseCsv('name\n"unclosed'))
  assert.throws(() => parseCsv('name\n"closed"junk'))
  assert.throws(() => parseCsv('name\nx"y'))
  assert.throws(() => participantsFromCsv('name,group\n,Design'))
  assert.throws(() => participantsFromCsv('name,姓名\nA,A'))
  assert.throws(() => participantsFromCsv('email\nx@example.net'))
  assert.throws(() => participantsFromCsv('name\nx,unexpected'))
  for (const invalid of ['0', '-1', '1.2', '1e3', '1 item', '9007199254740992']) {
    assert.throws(() => prizesFromCsv('title,qty\nPrize,' + invalid, 1))
  }
})

test('CSV export quotes special characters and neutralizes spreadsheet formulas', () => {
  const rows = serializeCsv([['A,"B"', ' line\nbreak', ' =1+2', '\ttext', '＠formula', 3]])
  assert.equal(rows, `"A,""B"""," line\nbreak","' =1+2","'\ttext","'＠formula","3"`)
})
