const { test, expect } = require('@playwright/test');
const { performance } = require('node:perf_hooks');

for (const count of [100, 500, 1000]) {
  test(`can load ${count} people and confirm a 20-person round`, async ({ page }, testInfo) => {
    await page.addInitScript(size => {
      const participants = Array.from({ length: size }, (_, i) => ({ id: 'p' + i, name: 'Test ' + i }));
      const prizes = [{ id: 'a', title: 'Performance prize', quantity: 20, remainingQuantity: 20, order: 0 }];
      const now = new Date().toISOString();
      localStorage.setItem('lucky-draw-sessions', JSON.stringify([{
        id: 'perf', name: 'Performance', color: '#123456', createdAt: now, lastModified: now, participants, prizes, winners: []
      }]));
    }, count);

    const loadStarted = performance.now();
    await page.goto('./#/draw');
    await expect(page.locator('.participant-card')).toHaveCount(count, { timeout: 10000 });
    const loaded = performance.now();

    await page.locator('.party-controls select').selectOption('20');
    const roundStarted = performance.now();
    await page.locator('.party-start').click();
    await expect(page.locator('.party-winners .participant-card')).toHaveCount(20, { timeout: 8000 });
    const displayed = performance.now();

    await page.getByRole('button', { name: '確認所有獲獎者' }).click();
    await expect(page.locator('.party-winners')).toHaveCount(0, { timeout: 3000 });
    const confirmed = performance.now();
    const summary = {
      participants: count, loadMs: Math.round(loaded - loadStarted),
      roundMs: Math.round(displayed - roundStarted), confirmMs: Math.round(confirmed - displayed)
    };
    console.log(JSON.stringify(summary));
    await testInfo.attach('performance', { body: JSON.stringify(summary), contentType: 'application/json' });

    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lucky-draw-sessions'))[0]);
    expect(saved.winners).toHaveLength(20);
    expect(saved.prizes[0].remainingQuantity).toBe(0);
  });
}
