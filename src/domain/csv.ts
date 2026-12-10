// Parse complete records, including line breaks and escaped quotes in quoted cells.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let value = ''
  let state: 'plain' | 'quoted' | 'closed' = 'plain'
  const source = text.replace(/^\uFEFF/, '')

  function finishField() {
    row.push(value.trim())
    value = ''
    state = 'plain'
  }

  function finishRow() {
    finishField()
    if (row.some(Boolean)) rows.push(row)
    row = []
  }

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (state === 'quoted') {
      if (char !== '"') value += char
      else if (source[i + 1] === '"') {
        value += '"'
        i++
      } else state = 'closed'
    } else if (char === ',') {
      finishField()
    } else if (char === '\r' || char === '\n') {
      finishRow()
      if (char === '\r' && source[i + 1] === '\n') i++
    } else if (char === '"' && state === 'plain' && !value.trim()) {
      state = 'quoted'
    } else if (state === 'closed' || char === '"') {
      if (state !== 'closed' || char.trim()) throw new Error('CSV 引號格式錯誤。')
    } else {
      value += char
    }
  }
  if (state === 'quoted') throw new Error('CSV 引號未關閉。')
  finishRow()
  if (rows.length < 2) throw new Error('CSV 需要標題列及至少一筆資料。')
  return rows
}

function csvRecords(text: string, aliases: Record<string, string[]>, required: string) {
  const [header, ...rows] = parseCsv(text)
  const columns = header.map(name => Object.keys(aliases).find(key => aliases[key].includes(name.toLowerCase())))
  const known = columns.filter(Boolean)
  if (!columns.includes(required)) throw new Error(`找不到「${aliases[required][0]}」欄位。`)
  if (new Set(known).size !== known.length) throw new Error('CSV 欄位重複。')

  return rows.map((row, index) => {
    const record: Record<string, string> = {}
    columns.forEach((key, column) => { if (key) record[key] = row[column] ?? '' })
    if (row.length > header.length || !record[required]) throw new Error(`CSV 第 ${index + 1} 筆資料格式錯誤。`)
    return record
  })
}

export function participantsFromCsv(text: string) {
  return csvRecords(text, {
    name: ['姓名', 'name', 'names'],
    email: ['電子郵件', '电子邮件', 'email', 'emails'],
    position: ['職位', '职位', '職稱', '职称', 'position', 'job', 'title'],
    group: ['群組', '群组', '部門', '部门', 'group', 'department', 'team']
  }, 'name').map(({ name, email, position, group }) => ({ name, email, position, group }))
}

function csvInteger(text: string, fallback: number, min: number, field: string) {
  if (!text) return fallback
  const value = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value < min) {
    throw new Error(`CSV 的「${field}」必須是大於或等於 ${min} 的整數。`)
  }
  return value
}

export function prizesFromCsv(text: string, startOrder: number) {
  return csvRecords(text, {
    title: ['獎品名稱', '奖品名称', '名稱', '名称', 'title', 'name'],
    description: ['描述', 'description', 'desc'],
    quantity: ['數量', '数量', 'quantity', 'qty'],
    order: ['順序', '顺序', 'order']
  }, 'title').map(({ title, description, quantity, order }, index) => ({
    title, description,
    quantity: csvInteger(quantity, 1, 1, '數量'),
    order: csvInteger(order, startOrder + index, 0, '順序')
  }))
}

export function serializeCsv(rows: (string | number)[][]) {
  return rows.map(row => row.map(field => {
    const value = String(field)
    const formula = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(value)
    return '"' + (formula ? "'" : '') + value.replace(/"/g, '""') + '"'
  }).join(',')).join('\r\n')
}
