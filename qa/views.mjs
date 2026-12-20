import { browser, capture, sizes, save, audit } from './browser.mjs';
const report = [];
const errors = [];
for (const [width, height] of sizes) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < 960 });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + r.url());
  });
  await p.goto(process.env.URL || 'http://127.0.0.1:5174/');
  await p.waitForSelector('.orbit svg');
  for (const [i, name] of ['geo', 'sketch', 'trig', 'graph', 'seq', 'stats', 'quiz', 'paper'].entries()) {
    await p.locator('nav button').nth(i).click();
    if (i === 1) await p.getByText('Tam giác', { exact: true }).click();
    if (i === 2) await p.getByText('sin(x) = m', { exact: true }).click();
    if (i === 3) await p.waitForSelector('.graph-plot');
    await p.locator('.pending:visible').waitFor({ state: 'detached' });
    await capture(p, name + '-' + width);
    const metrics = await p.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      heights: [
        ...document.querySelectorAll('.orbit, .graph-plot canvas, .sheet-body, .trig-studio, .practice, .lab'),
      ]
        .filter((n) => n.clientWidth)
        .map((n) => [
          n.className.slice(0, 14),
          n.clientHeight,
          n.scrollHeight,
          n.clientWidth,
          n.scrollWidth,
        ]),
    }));
    const issues = await audit(p);
    report.push({ width, name, ...metrics, issues });
    save('screens', { report, errors });
    console.log(
      name,
      width,
      metrics,
      issues.map((e) => e[0] + e[1].length)
    );
  }
  await p.locator('nav button').first().click();
  await p.getByTitle('Chế độ tối').click();
  await p.locator('.sheet').getByText('Mở tất cả').click();
  await capture(p, 'dark-' + width);
  await p.close();
}
console.log(errors);
await browser.close();
