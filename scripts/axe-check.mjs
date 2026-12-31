import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const axeSource = await readFile('node_modules/axe-core/axe.min.js', 'utf8');
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args:['--no-sandbox'] });
for (const [label, viewport] of [['desktop',{width:1440,height:1000}],['mobile',{width:390,height:844}]]) {
  const page = await browser.newPage({ viewport });
  await page.goto('http://127.0.0.1:4173', {waitUntil:'networkidle'});
  await page.addScriptTag({ content: axeSource });
  const result = await page.evaluate(async () => await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice'] } }));
  console.log(`\n== ${label}: ${result.violations.length} violations ==`);
  for (const violation of result.violations) {
    console.log(`- ${violation.id} [${violation.impact}] ${violation.help} (${violation.nodes.length})`);
    for (const node of violation.nodes.slice(0, 6)) console.log('   ', node.target.join(' '), '::', node.failureSummary?.split('\n').slice(0,3).join(' | '));
  }
  if (label === 'desktop') {
    await page.getByRole('button', {name:'玩法說明 How it works'}).click();
    const dialogResult = await page.evaluate(async () => await window.axe.run(document.querySelector('dialog'), { runOnly: { type:'tag', values:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice'] } }));
    console.log(`\n== dialog: ${dialogResult.violations.length} violations ==`);
    for (const v of dialogResult.violations) console.log(`- ${v.id} [${v.impact}] ${v.help} (${v.nodes.length})`);
  }
  await page.close();
}
await browser.close();
