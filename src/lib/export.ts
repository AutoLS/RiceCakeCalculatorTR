import {
  formatChance,
  formatMultiple,
  formatSignedPercent,
  formatSignedTickets,
  formatTickets,
  getStrategyMeta,
  type Player,
  type StrategyPlan,
} from './calculator';

/** Plain-text export used by the Copy plan button. */
export function formatPlanForClipboard(
  plan: StrategyPlan,
  players: readonly Player[],
  tickets: number,
): string {
  const meta = getStrategyMeta(plan.id);
  return [
    'Rice Cake Cup — Voting Calculator plan',
    `${meta.title} · ${formatTickets(tickets)} tickets available`,
    '',
    ...plan.outcomes.map((outcome, index) => {
      const player = players[index];
      if (outcome.votes === 0) {
        return `${outcome.name} (${formatChance(outcome.chancePct, 2)} at ${formatMultiple(player.payoutMultiple)}): not backed → 0 back`;
      }
      return `${outcome.name} (${formatChance(outcome.chancePct, 2)} at ${formatMultiple(player.payoutMultiple)}): ${formatTickets(outcome.votes)} votes → ${formatTickets(outcome.payout)} back if they win (net ${formatSignedTickets(outcome.net)})`;
    }),
    '',
    `Staked: ${formatTickets(plan.totalStake)}${plan.unused > 0 ? ` · Kept in wallet: ${formatTickets(plan.unused)}` : ''}`,
    `Chance to finish ahead: ${formatChance(plan.metrics.chanceProfitPct)} · Max return: ${formatMultiple(plan.metrics.maxReturnMultiple)} · Worst case: ${formatSignedPercent(plan.metrics.worstReturnPct)}`,
    `Fair expected payout: ${formatTickets(Math.round(plan.metrics.expectedPayout))} (fair odds; not a forecast)`,
  ].join('\n');
}
