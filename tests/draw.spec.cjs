const { test, expect } = require('@playwright/test');
const url = './#/draw';
test.beforeEach(async ({page}) => {
 await page.addInitScript(() => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded','1');
  const participants = Array.from({length:20},(_,i)=>({id:'p'+i,name:'Test '+i,isWinner:false}));
  const prizes = [{id:'a',title:'Test prize',quantity:10,remainingQuantity:10,order:0}];
  const session = {id:'test',name:'Test session',color:'#123456',createdAt:new Date().toISOString(),lastModified:new Date().toISOString(),participants,prizes,winners:[]};
  localStorage.setItem('lucky-draw-sessions',JSON.stringify([session, { ...session, id: 'other', name: 'Other session', participants: [], prizes: [] }]));
  localStorage.setItem('lucky-draw-active-session','test');
 });
 await page.goto(url);
});
const state = page => page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-draw-sessions'))[0]);
async function draw(page,n){
 await page.locator('.party-controls select').selectOption(String(n));
 await page.locator('.party-start').click();
 await expect(page.locator('.party-winners .participant-card')).toHaveCount(n,{timeout:10000});
}
test('one press, three winners, stock only on confirm',async({page})=>{
 await draw(page,3);
 expect((await state(page)).prizes[0].remainingQuantity).toBe(10);
 await expect(page.locator('.party-start')).toBeDisabled();
 await page.getByRole('button',{name:'確認所有獲獎者'}).click();
 const s=await state(page);
 expect(s.prizes[0].remainingQuantity).toBe(7);
 expect(s.participants.filter(p=>p.isWinner)).toHaveLength(3);
 await expect(page.locator('.party-winners')).toHaveCount(0);
 await page.reload();
 expect((await state(page)).winners).toHaveLength(3);
});
test('redraw and reload preserve stock',async({page})=>{
 await draw(page,2);
 await page.getByRole('button',{name:'重新抽獎'}).click();
 await expect(page.locator('.party-winners .participant-card')).toHaveCount(2,{timeout:10000});
 expect((await state(page)).prizes[0].remainingQuantity).toBe(10);
 await page.reload();
 await expect(page.locator('.party-winners')).toHaveCount(0);
 expect((await state(page)).prizes[0].remainingQuantity).toBe(10);
});
test('rapid clicks do not create overlapping rounds',async({page})=>{
 await page.locator('.party-controls select').selectOption('1');
 await page.locator('.party-start').evaluate(b=>{b.click();b.click();b.click()});
 await expect(page.locator('.party-winners .participant-card')).toHaveCount(1,{timeout:10000});
 await page.getByRole('button',{name:'確認獲獎者',exact:true}).click();
 expect((await state(page)).prizes[0].remainingQuantity).toBe(9);
});

test('inventory caps next round and exhausted stock disables start',async({page})=>{
 await draw(page,10);
 await page.getByRole('button',{name:'確認所有獲獎者'}).click();
 expect((await state(page)).prizes[0].remainingQuantity).toBe(0);
 await expect(page.locator('.party-start')).toBeDisabled();
 await expect(page.locator('.party-controls select option')).toHaveCount(0);
});
test('leaving unconfirmed round preserves inventory',async({page})=>{
 await draw(page,2);
 page.once('dialog',d=>d.accept());
 await page.getByRole('link',{name:'← 返回首頁'}).click();
 await expect(page).toHaveURL(/#\/$/);
 expect((await state(page)).prizes[0].remainingQuantity).toBe(10);
 expect((await state(page)).participants.filter(p=>p.isWinner)).toHaveLength(0);
});

test('confirmed winners never repeat in subsequent rounds and nothing auto-starts', async ({ page }) => {
  await draw(page, 5);
  await page.getByRole('button', { name: '確認所有獲獎者' }).click();
  const first = await state(page);
  await expect(page.locator('.party-start')).toBeEnabled();
  await draw(page, 5);
  await page.getByRole('button', { name: '確認所有獲獎者' }).click();
  const second = await state(page);
  expect(new Set(second.winners.map(p => p.id)).size).toBe(10);
  expect(second.winners.slice().filter(p => first.winners.some(w => w.id === p.id))).toHaveLength(5);
  expect(second.winners.every(p => p.prizeId === 'a')).toBe(true);
});

test('session actions are disabled while animating and awaiting confirmation', async ({ page }) => {
  const selector = page.getByRole('combobox', { name: '抽獎場次' });
  const remove = page.getByRole('button', { name: '刪除場次' });
  const create = page.getByRole('button', { name: '建立新場次' });
  await page.locator('.party-start').click();
  await expect(page.getByRole('button', { name: '停止抽獎' })).toBeVisible();
  await expect(selector).toBeDisabled();
  await expect(remove).toBeDisabled();
  await expect(create).toBeDisabled();
  await expect(page.locator('.party-winners .participant-card')).toHaveCount(1);
  await expect(selector).toBeDisabled();
  await expect(remove).toBeDisabled();
  await page.getByRole('button', { name: '取消本輪' }).click();
  await expect(selector).toBeEnabled();
  await expect(remove).toBeEnabled();
  expect((await state(page)).prizes[0].remainingQuantity).toBe(10);
  await selector.selectOption('other');
  await expect(page).toHaveURL(/#\/draw$/);
  await expect(page.getByText('無可用參與者')).toBeVisible();
});

test('failed confirmation shows an error, keeps drawn cards and succeeds on retry', async ({ page }) => {
  await draw(page, 2);
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    window.rejectWrites = true;
    Storage.prototype.setItem = function (key, value) {
      if (window.rejectWrites && key === 'lucky-draw-sessions') throw new DOMException('Full', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  });
  const confirm = page.getByRole('button', { name: '確認所有獲獎者' });
  const cards = page.locator('.party-winners .participant-card h3');
  const drawn = await cards.allTextContents();
  await confirm.click();
  await expect(page.getByRole('alert')).toContainText('無法儲存資料');
  await expect(cards).toHaveText(drawn);
  expect((await state(page)).winners).toHaveLength(0);
  expect((await state(page)).prizes[0].remainingQuantity).toBe(10);
  await page.evaluate(() => { window.rejectWrites = false; });
  await confirm.click();
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await state(page)).prizes[0].remainingQuantity).toBe(8);
});

test('a competing tab cannot edit under the draw lock or overwrite the result afterwards', async ({ page, context }) => {
  const competing = await context.newPage();
  await competing.goto('./#/');
  const sample = competing.getByRole('button', { name: '載入聖誕派對範例數據' });
  await expect(sample).toBeEnabled();
  await draw(page, 2);
  await sample.click();
  await expect(competing.getByRole('alert')).toContainText('另一個分頁正在抽獎');
  expect((await state(page)).participants).toHaveLength(20);
  await page.getByRole('button', { name: '確認所有獲獎者' }).click();
  await expect(competing.getByRole('alert')).toContainText('另一個分頁已修改');
  await expect(sample).toBeDisabled();
  await competing.reload();
  await expect(sample).toBeEnabled();
  expect((await state(competing)).winners).toHaveLength(2);
});

test('legacy JSON restore creates a new session and invalid restore leaves stored data untouched', async ({ page }) => {
  await page.goto('./#/settings');
  const original = await state(page);
  const input = page.locator('input[type=file]');
  const legacy = { name: '舊版活動', schemaVersion: 1, participants: original.participants, prizes: original.prizes };
  const file = data => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await input.setInputFiles(file({ ...legacy, schemaVersion: 99 }));
  await expect(page.getByRole('alert')).toContainText('資料格式錯誤');
  expect(await state(page)).toEqual(original);
  page.once('dialog', dialog => dialog.accept());
  await input.setInputFiles(file(legacy));
  const select = page.getByRole('combobox', { name: '抽獎場次' });
  await expect(select.locator('option')).toHaveCount(3);
  await expect(select.locator('option:checked')).toContainText('舊版活動（還原）');
  expect(await state(page)).toEqual(original);
});

test('CSV import is atomic and handles a quoted multiline prize', async ({ page }) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: /新增獎品/ }).click();
  const input = page.locator('input[type=file][accept=".csv"]');
  const file = csv => ({ name: 'prizes.csv', mimeType: 'application/octet-stream', buffer: Buffer.from(csv) });
  let errorMessage;
  page.once('dialog', async dialog => { errorMessage = dialog.message(); await dialog.accept(); });
  await input.setInputFiles(file('title,quantity\nValid,2\nBad,-1'));
  await expect.poll(() => errorMessage).toContain('整數');
  expect((await state(page)).prizes).toHaveLength(1);

  page.once('dialog', dialog => dialog.accept());
  await input.setInputFiles(file('title,description,quantity,order\n"Prize, two","first\nsecond",2,0'));
  await expect.poll(async () => (await state(page)).prizes.length).toBe(2);
  expect((await state(page)).prizes[1]).toMatchObject({
    title: 'Prize, two', description: 'first\nsecond', quantity: 2, remainingQuantity: 2, order: 0
  });
});

test('list editing retains the form after a failed write, then edits and deletes the same participant', async ({ page }) => {
  await page.goto('./#/check');
  const row = page.getByRole('row').filter({ has: page.getByText('Test 0', { exact: true }) });
  await row.getByRole('button', { name: '編輯' }).click();
  const name = page.getByPlaceholder('姓名');
  await name.fill('Edited participant');
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    window.rejectWrites = true;
    Storage.prototype.setItem = function (key, value) {
      if (window.rejectWrites && key === 'lucky-draw-sessions') throw new DOMException('Full', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  });
  const save = page.getByRole('button', { name: '儲存' });
  await save.click();
  await expect(page.getByRole('alert')).toContainText('無法儲存資料');
  await expect(page.getByPlaceholder('姓名')).toHaveValue('Edited participant');
  expect((await state(page)).participants[0].name).toBe('Test 0');
  await page.evaluate(() => { window.rejectWrites = false; });
  await save.click();
  const edited = page.getByRole('row').filter({ has: page.getByText('Edited participant', { exact: true }) });
  await expect(edited).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await edited.getByRole('button', { name: '刪除' }).click();
  await expect(edited).toHaveCount(0);
  expect((await state(page)).participants).toHaveLength(19);
});

test('results reset restores stock and permits previously confirmed participants to draw again', async ({ page }) => {
  await draw(page, 2);
  await page.getByRole('button', { name: '確認所有獲獎者' }).click();
  await page.goto('./#/results');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: /清除所有/ }).click();
  await expect.poll(async () => (await state(page)).winners).toHaveLength(0);
  expect((await state(page)).prizes[0].remainingQuantity).toBe(10);
});
