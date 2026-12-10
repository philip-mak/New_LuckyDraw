const { test, expect } = require('@playwright/test');
const url = 'http://127.0.0.1:4173/New_LuckyDraw/#/draw';
test.beforeEach(async ({page}) => {
 await page.addInitScript(() => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded','1');
  const participants = Array.from({length:20},(_,i)=>({id:'p'+i,name:'Test '+i,isWinner:false}));
  const prizes = [{id:'a',title:'Test prize',quantity:10,remainingQuantity:10,order:0}];
  const session = {id:'test',name:'Test session',color:'#123456',createdAt:new Date().toISOString(),lastModified:new Date().toISOString(),participants,prizes,winners:[]};
  localStorage.setItem('lucky-draw-sessions',JSON.stringify([session]));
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
