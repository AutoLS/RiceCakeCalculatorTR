import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

await mkdir('artifacts', { recursive: true });
const url = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});

const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

const ticketInput = page.locator('.ticket-input');
const chanceInput = (player) => page.getByRole('textbox', { name: `${player}號選手 win chance in percent` });
const planButton = (id) => page.locator(`.plan-button[data-strategy="${id}"]`);
const planTitle = () => page.locator('#plan-title').innerText();
const bestTitle = () => page.locator('#best-pick-title').innerText();
const votes = () =>
  page.locator('.votes-value').allInnerTexts().then((items) => items.map((v) => Number(v.replaceAll(',', ''))));
const payouts = () =>
  page.locator('.outcome-back strong').allInnerTexts().then((items) => items.map((v) => Number(v.replaceAll(',', ''))));
const nets = () => page.locator('.outcome-net').allInnerTexts();
const setTickets = async (value) => {
  await ticketInput.fill(String(value));
};
const setOdds = async (odds) => {
  for (let index = 0; index < odds.length; index += 1) {
    await chanceInput(index + 1).fill(String(odds[index]));
  }
};

// 1. Default = game screenshot: 726 tickets, 10/10/50/20/10, balanced is both shown and top pick.
assert.equal(await ticketInput.inputValue(), '726');
assert.equal(await planTitle(), 'Balanced Hedge');
assert.equal(await bestTitle(), 'Balanced Hedge');
assert.deepEqual(await votes(), [109, 0, 436, 181, 0]);
assert.deepEqual(await payouts(), [1090, 0, 872, 905, 0]);
assert.deepEqual(await nets(), ['+364', '−726', '+146', '+179', '−726']);
assert.equal(await page.locator('.sum-pill').innerText().then((t) => t.replace(/\s+/g, ' ')), 'Total 100%');
assert.equal(await page.locator('.best-show').isDisabled(), true);
assert.equal(await page.locator('.best-show').innerText().then((t) => t.replace(/\s+/g, ' ')), 'Showing this plan');
assert.deepEqual(await page.locator('.ticket-preset').allInnerTexts(), ['100', '500', '1,000']);
assert.equal(await page.locator('.ticket-preset.is-active').count(), 0);
assert.equal(await planButton('balanced').getAttribute('aria-pressed'), 'true');
assert.equal(await planButton('balanced').locator('.plan-pick').count(), 1);

// 2. Selecting each play updates allocation, payouts, and the active state.
for (const [id, expectedVotes, expectedPayouts, expectedTitle] of [
  ['hedge', [72, 72, 366, 144, 72], [720, 720, 732, 720, 720], 'Zero-Risk Hedge'],
  ['jackpot', [726, 0, 0, 0, 0], [7260, 0, 0, 0, 0], 'Maximum Jackpot'],
  ['safest', [0, 0, 726, 0, 0], [0, 0, 1452, 0, 0], 'Safest Single-Bet'],
  ['balanced', [109, 0, 436, 181, 0], [1090, 0, 872, 905, 0], 'Balanced Hedge'],
]) {
  await planButton(id).click();
  assert.equal(await planTitle(), expectedTitle);
  assert.deepEqual(await votes(), expectedVotes, `${id} votes`);
  assert.deepEqual(await payouts(), expectedPayouts, `${id} payouts`);
  assert.equal(await planButton(id).getAttribute('aria-pressed'), 'true');
}

// 3. Select the hedge, then use the best-pick shortcut to load the recommendation.
await planButton('hedge').click();
assert.equal(await planTitle(), 'Zero-Risk Hedge');
assert.equal(await bestTitle(), 'Balanced Hedge');
assert.equal(await page.locator('.best-show').innerText().then((t) => t.replace(/\s+/g, ' ')), 'Show Balanced plan');
await page.locator('.best-show').click();
assert.equal(await planTitle(), 'Balanced Hedge');
assert.equal(await page.locator('.best-show').isDisabled(), true);

// 4. 567-ticket worked example still exact.
await ticketInput.fill('567');
await planButton('hedge').click();
assert.deepEqual(await votes(), [56, 56, 287, 112, 56]);
assert.deepEqual(await payouts(), [560, 560, 574, 560, 560]);
assert.deepEqual(await nets(), ['−7', '−7', '+7', '−7', '−7']);

// 5. Ticket changes recalculate every play, presets, and stepper.
await ticketInput.fill('1000');
assert.deepEqual(await votes(), [100, 100, 500, 200, 100]);
assert.deepEqual(await payouts(), [1000, 1000, 1000, 1000, 1000]);
assert.match(await planButton('balanced').innerText(), /80% ahead/);
assert.equal(await page.locator('.ticket-preset.is-active').innerText(), '1,000');
await page.getByRole('button', { name: '500', exact: true }).click();
assert.equal(await ticketInput.inputValue(), '500');
assert.equal(await page.locator('.ticket-preset.is-active').innerText(), '500');
await page.getByRole('button', { name: 'Increase tickets by 10' }).click();
assert.equal(await ticketInput.inputValue(), '510');
await ticketInput.focus();
await page.keyboard.press('ArrowDown');
assert.equal(await ticketInput.inputValue(), '500');
await ticketInput.fill('9999');
assert.equal(await ticketInput.inputValue(), '5000');
await ticketInput.fill('5a000');
assert.equal(await ticketInput.inputValue(), '5000');

// 6. Per-player caps and the 2,000 hedge ceiling are surfaced.
await ticketInput.fill('2500');
await planButton('hedge').click();
assert.deepEqual(await votes(), [200, 200, 1000, 400, 200]);
assert.deepEqual(await payouts(), [2000, 2000, 2000, 2000, 2000]);
const note2500 = await page.locator('.plan-note').innerText();
assert.match(note2500, /500 tickets stay in your wallet/);
assert.match(await page.locator('.result-foot').innerText(), /2,000 staked of 2,500 · 500 kept in wallet/);

// 7. Cap edge for jackpot leaves a sub-10 sliver in the wallet.
await ticketInput.fill('1001');
await planButton('jackpot').click();
assert.deepEqual(await votes(), [1000, 0, 0, 0, 0]);
assert.match(await page.locator('.plan-note').innerText(), /1 ticket stays unspent/);

// 8. Below the hedge threshold it locks; other feasible plans still load normally.
await ticketInput.fill('50');
assert.equal(await planButton('hedge').isDisabled(), true);
assert.match(await planButton('hedge').innerText(), /Needs 100 tickets/);
assert.equal(await planTitle(), 'Maximum Jackpot');
await planButton('balanced').click();
assert.equal(await planTitle(), 'Balanced Hedge');
assert.deepEqual(await votes(), [10, 0, 28, 12, 0]);

// 9. Below the global minimum gives friendly error states and safe recovery.
await ticketInput.fill('5');
await page.waitForSelector('.results-panel.is-error');
assert.equal(await planTitle(), 'Check your numbers');
assert.equal(await bestTitle(), "Can't pick yet");
assert.match(await page.locator('.ticket-error').innerText(), /At least 10 tickets/);
assert.equal(await page.locator('.plan-button:not(:disabled)').count(), 0);
assert.deepEqual(await votes(), [NaN, NaN, NaN, NaN, NaN]);
await page.getByRole('button', { name: 'Increase tickets by 10' }).click();
assert.equal(await ticketInput.inputValue(), '15');
assert.equal(await planTitle(), 'Maximum Jackpot');
assert.equal(await bestTitle(), 'Safest Single-Bet');
await page.getByRole('button', { name: 'Show Single-Bet plan' }).click();
assert.equal(await planTitle(), 'Safest Single-Bet');
assert.deepEqual(await votes(), [0, 0, 15, 0, 0]);

await ticketInput.fill('');
await page.waitForSelector('.results-panel.is-error');
assert.equal(await ticketInput.getAttribute('aria-invalid'), 'true');
assert.match(await page.locator('.results-error p').innerText(), /Enter how many tickets/);

// 10. Restore 726; the selected plan stays, then the best-pick shortcut loads Balanced.
await ticketInput.fill('726');
await page.waitForFunction(() => document.querySelector('#plan-title')?.textContent === 'Safest Single-Bet');
assert.equal(await bestTitle(), 'Balanced Hedge');
await page.locator('.best-show').click();
assert.equal(await planTitle(), 'Balanced Hedge');
assert.equal(await page.locator('.best-show').isDisabled(), true);

// 11. Edit win chances: invalid totals explain exactly how to fix the board.
await chanceInput(3).fill('60');
assert.equal(await page.locator('.sum-pill').innerText().then((t) => t.replace(/\s+/g, ' ')), 'Total 110% · remove 10%');
assert.equal(await planTitle(), 'Check your numbers');
assert.equal(await bestTitle(), "Can't pick yet");
assert.match(await page.locator('.results-error p').innerText(), /Win chances total 110% — they must equal 100%\. Remove 10% from the board\./);
assert.equal(await page.locator('.plan-button:not(:disabled)').count(), 0);
assert.deepEqual(await votes(), [NaN, NaN, NaN, NaN, NaN]);
assert.equal(await page.locator('.chance-input').nth(2).getAttribute('aria-invalid'), 'false');

await chanceInput(3).fill('50');
await page.waitForFunction(() => document.querySelector('.sum-pill')?.textContent?.includes('Total 100%'));
assert.equal(await planTitle(), 'Balanced Hedge');

// Empty field message and canonicalization on blur.
await chanceInput(5).fill('');
assert.match(await page.locator('.results-error p').innerText(), /Every player needs a win chance above 0%/);
assert.equal(await chanceInput(5).getAttribute('aria-invalid'), 'true');
assert.equal(await page.locator('.plan-button:not(:disabled)').count(), 0);
await chanceInput(5).fill('10.0');
await chanceInput(5).blur();
assert.equal(await chanceInput(5).inputValue(), '10');
await page.waitForFunction(() => document.querySelector('#plan-title')?.textContent === 'Balanced Hedge');

// 12. Change the whole board to equal 20% and check every strategy recomputes.
await setOdds([20, 20, 20, 20, 20]);
await page.waitForFunction(() => document.querySelector('.sum-pill')?.textContent?.includes('Total 100%'));
assert.equal(await bestTitle(), 'Balanced Hedge');
assert.match(await page.locator('.player-card[data-player="1"] .player-head span').innerText(), /5× payout/i);
assert.match(await page.locator('.player-card[data-player="3"] .player-head span').innerText(), /5× payout/i);
await planButton('hedge').click();
assert.deepEqual(await votes(), [146, 145, 145, 145, 145]);
assert.deepEqual(await payouts(), [730, 725, 725, 725, 725]);
await planButton('safest').click();
assert.deepEqual(await votes(), [726, 0, 0, 0, 0]);
assert.deepEqual(await payouts(), [3630, 0, 0, 0, 0]);
await ticketInput.fill('49');
await page.waitForFunction(() => document.querySelector('.sum-pill')?.textContent?.includes('Total 100%'));
assert.equal(await planButton('hedge').isDisabled(), true);
assert.match(await planButton('hedge').innerText(), /Needs 50 tickets/);
await ticketInput.fill('726');
await planButton('balanced').click();

// 13. Change odds so the recommendation must flip to a different player's favourite.
await setOdds([1, 1, 1, 1, 96]);
await page.waitForFunction(() => document.querySelector('#best-pick-title')?.textContent === 'Safest Single-Bet');
assert.match(await page.locator('.best-show').innerText(), /Show Single-Bet plan/);
assert.equal(await page.locator('.plan-title-short').count(), 4);
await page.locator('.best-show').click();
assert.equal(await planTitle(), 'Safest Single-Bet');
assert.deepEqual(await votes(), [0, 0, 0, 0, 726]);
assert.deepEqual(await payouts(), [0, 0, 0, 0, 756]);
assert.equal(await planButton('hedge').isDisabled(), true);
assert.match(await planButton('hedge').innerText(), /Needs 1,000 tickets/);
assert.equal(await page.locator('.outcome-row').last().locator('.outcome-net').innerText(), '+30');

// 14. Reset returns to the game screenshot defaults and balanced plan.
await page.getByRole('button', { name: 'Reset to the game defaults' }).click();
assert.equal(await ticketInput.inputValue(), '726');
const resetOdds = await page.locator('.chance-input').evaluateAll((inputs) => inputs.map((input) => input.value));
assert.deepEqual(resetOdds, ['10', '10', '50', '20', '10']);
assert.equal(await planTitle(), 'Balanced Hedge');
assert.equal(await bestTitle(), 'Balanced Hedge');
assert.deepEqual(await votes(), [109, 0, 436, 181, 0]);

// 15. Copy plan exports a useful plain-text plan.
await page.getByRole('button', { name: 'Copy this plan as text' }).click();
await page.waitForFunction(() => document.querySelector('.copy-button')?.textContent?.includes('Copied!'));
const clip = await page.evaluate(() => navigator.clipboard.readText());
assert.match(clip, /Rice Cake Cup — Voting Calculator plan/);
assert.match(clip, /Balanced Hedge · 726 tickets available/);
assert.match(clip, /Player 3 \(50% at 2×\): 436 votes → 872 back if they win \(net \+146\)/);
assert.match(clip, /Chance to finish ahead: 80% · Max return: 1.5× · Worst case: −100%/);

// 16. Rules dialog opens, locks scroll, closes with Escape, and closes with its button.
await page.getByRole('button', { name: '玩法說明 How it works' }).click();
const dialog = page.locator('dialog.rules-dialog');
await dialog.waitFor({ state: 'visible' });
assert.equal(await dialog.locator('#rules-title').innerText(), 'How this calculator thinks');
assert.equal(await page.evaluate(() => document.body.classList.contains('modal-open')), true);
await page.keyboard.press('Escape');
await dialog.waitFor({ state: 'hidden' });
await page.waitForFunction(() => !document.body.classList.contains('modal-open'));
await page.getByRole('button', { name: '玩法說明 How it works' }).click();
await dialog.waitFor({ state: 'visible' });
await page.getByRole('button', { name: 'Back to the calculator' }).click();
await dialog.waitFor({ state: 'hidden' });

// 17. No browser errors in the desktop flow.
assert.deepEqual(errors, []);

// 18. Mobile layout and controls.
const mobile = await context.newPage();
await mobile.setViewportSize({ width: 390, height: 844 });
await mobile.goto(url, { waitUntil: 'networkidle' });
await mobile.evaluate(() => document.fonts.ready);
assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
assert.equal(await mobile.locator('.game-window').evaluate((el) => el.scrollWidth - el.clientWidth), 0);
assert.equal(await mobile.locator('.results-panel').evaluate((el) => el.scrollWidth - el.clientWidth), 0);
await mobile.locator('.ticket-input').fill('567');
await mobile.locator('.plan-button[data-strategy="hedge"]').click();
assert.deepEqual(
  await mobile.locator('.votes-value').allInnerTexts().then((items) => items.map((v) => Number(v.replaceAll(',', '')))),
  [56, 56, 287, 112, 56],
);
const fullTitles = await mobile.locator('.plan-title-full').evaluateAll((els) =>
  els.map((el) => ({ text: el.textContent, display: getComputedStyle(el).display })),
);
assert.deepEqual(fullTitles.map((item) => item.text), ['Zero-Risk Hedge', 'Balanced Hedge', 'Maximum Jackpot', 'Safest Single-Bet']);
assert.ok(fullTitles.every((item) => item.display !== 'none'));
assert.ok((await mobile.locator('.plan-button[data-strategy="balanced"]').evaluate((el) => el.scrollWidth - el.clientWidth)) <= 1);
await mobile.getByRole('textbox', { name: '3號選手 win chance in percent' }).fill('40');
await mobile.waitForSelector('.results-panel.is-error');
await mobile.getByRole('textbox', { name: '3號選手 win chance in percent' }).fill('50');
await mobile.waitForFunction(() => document.querySelector('#plan-title')?.textContent === 'Zero-Risk Hedge');

await mobile.getByRole('button', { name: '玩法說明 How it works' }).click();
await mobile.locator('dialog.rules-dialog').waitFor({ state: 'visible' });
assert.ok((await mobile.locator('dialog.rules-dialog').evaluate((el) => el.scrollWidth - el.clientWidth)) <= 1);
await mobile.getByRole('button', { name: 'Close rules' }).click();
await mobile.locator('dialog.rules-dialog').waitFor({ state: 'hidden' });
await mobile.screenshot({ path: 'artifacts/mobile-check.png', fullPage: false });

const narrow = await context.newPage();
await narrow.setViewportSize({ width: 320, height: 844 });
await narrow.goto(url, { waitUntil: 'networkidle' });
assert.equal(await narrow.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
assert.equal(await narrow.locator('.player-card').first().evaluate((el) => el.scrollWidth - el.clientWidth), 0);
assert.equal(await narrow.locator('.ticket-panel').evaluate((el) => el.scrollWidth - el.clientWidth), 0);

await context.close();
await browser.close();
console.log('All end-to-end checks passed.');
