import { describe, expect, it } from 'vitest';
import {
  BALANCED_MAX_DEPLOY,
  DEFAULT_CHANCE_PCTS,
  MAX_PER_PLAYER,
  MAX_TOTAL_TICKETS,
  MIN_PER_PLAYER,
  PLAYERS,
  STRATEGIES,
  buildPlan,
  buildPlans,
  createPlayers,
  formatChance,
  formatMultiple,
  formatPercent,
  formatSignedPercent,
  formatSignedTickets,
  getHedgeLimits,
  getPlanInsight,
  getStrategyMeta,
  pickRecommended,
  validateChancePcts,
  type StrategyId,
  type StrategyPlan,
} from './calculator';

const IDS = STRATEGIES.map((strategy) => strategy.id);
const DEFAULT = [...DEFAULT_CHANCE_PCTS];

describe('the worked 567-ticket examples on the default board', () => {
  it('builds the exact zero-risk hedge from the brief', () => {
    const plan = buildPlan('hedge', 567, DEFAULT);
    expect(plan.feasible).toBe(true);
    expect(plan.allocation).toEqual([56, 56, 287, 112, 56]);
    expect(plan.totalStake).toBe(567);
    expect(plan.unused).toBe(0);
    expect(plan.outcomes.map((outcome) => outcome.payout)).toEqual([560, 560, 574, 560, 560]);
    expect(plan.outcomes.map((outcome) => outcome.net)).toEqual([-7, -7, 7, -7, -7]);
    expect(plan.metrics.chanceAnyReturnPct).toBe(100);
    expect(plan.metrics.chanceProfitPct).toBe(50);
    expect(plan.metrics.chanceLossPct).toBe(50);
    expect(plan.metrics.chanceFullLossPct).toBe(0);
    expect(plan.metrics.minPayout).toBe(560);
    expect(plan.metrics.maxPayout).toBe(574);
    expect(plan.metrics.expectedPayout).toBe(567);
    expect(plan.metrics.worstReturnPct).toBeCloseTo(-1.2346, 3);
    expect(plan.metrics.bestReturnPct).toBeCloseTo(1.2346, 3);
  });

  it('builds the 60 / 25 / 15 balanced hedge across the top three players', () => {
    const plan = buildPlan('balanced', 567, DEFAULT);
    expect(plan.feasible).toBe(true);
    expect(plan.allocation).toEqual([85, 0, 340, 142, 0]);
    expect(plan.outcomes.map((outcome) => outcome.payout)).toEqual([850, 0, 680, 710, 0]);
    expect(plan.metrics.chanceProfitPct).toBe(80);
    expect(plan.metrics.chanceFullLossPct).toBe(20);
    expect(plan.metrics.chanceAnyReturnPct).toBe(80);
    expect(plan.metrics.expectedPayout).toBe(567);
    expect(plan.metrics.maxPayout).toBe(850);
    expect(plan.metrics.maxReturnMultiple).toBeCloseTo(1.4991, 3);
  });

  it('builds the maximum jackpot plan in multiplier order', () => {
    const plan = buildPlan('jackpot', 567, DEFAULT);
    expect(plan.allocation).toEqual([567, 0, 0, 0, 0]);
    expect(plan.outcomes.map((outcome) => outcome.payout)).toEqual([5670, 0, 0, 0, 0]);
    expect(plan.metrics.chanceProfitPct).toBe(10);
    expect(plan.metrics.chanceFullLossPct).toBe(90);
    expect(plan.metrics.maxReturnMultiple).toBe(10);
    expect(plan.metrics.expectedPayout).toBe(567);
  });

  it('builds the safest single-bet on Player 3', () => {
    const plan = buildPlan('safest', 567, DEFAULT);
    expect(plan.allocation).toEqual([0, 0, 567, 0, 0]);
    expect(plan.outcomes.map((outcome) => outcome.payout)).toEqual([0, 0, 1134, 0, 0]);
    expect(plan.metrics.chanceProfitPct).toBe(50);
    expect(plan.metrics.chanceFullLossPct).toBe(50);
    expect(plan.metrics.maxReturnMultiple).toBe(2);
    expect(plan.metrics.expectedPayout).toBe(567);
  });

  it('picks the balanced hedge as the top pick at 567 tickets', () => {
    expect(pickRecommended(buildPlans(567, DEFAULT))).toBe('balanced');
  });
});

describe('the latest game screenshot: 726 tickets, 10 / 10 / 50 / 20 / 10', () => {
  it('handles 726 tickets with the same four-minute arithmetic', () => {
    const plans = buildPlans(726, DEFAULT);

    expect(plans.hedge.allocation).toEqual([72, 72, 366, 144, 72]);
    expect(plans.hedge.outcomes.map((outcome) => outcome.payout)).toEqual([
      720, 720, 732, 720, 720,
    ]);
    expect(plans.hedge.metrics.chanceProfitPct).toBe(50);
    expect(plans.hedge.metrics.maxReturnMultiple).toBeCloseTo(732 / 726, 8);

    expect(plans.balanced.allocation).toEqual([109, 0, 436, 181, 0]);
    expect(plans.balanced.outcomes.map((outcome) => outcome.payout)).toEqual([
      1090, 0, 872, 905, 0,
    ]);
    expect(plans.balanced.metrics.chanceProfitPct).toBe(80);
    expect(plans.balanced.metrics.chanceFullLossPct).toBe(20);

    expect(plans.jackpot.allocation).toEqual([726, 0, 0, 0, 0]);
    expect(plans.jackpot.outcomes[0].payout).toBe(7260);
    expect(plans.safest.allocation).toEqual([0, 0, 726, 0, 0]);
    expect(plans.safest.outcomes[2].payout).toBe(1452);

    expect(pickRecommended(plans)).toBe('balanced');
  });
});

describe('editable win chances', () => {
  it('derives payout multiples as 100 / win chance and rounds payouts down', () => {
    const board = createPlayers([10, 20, 30, 25, 15]);
    expect(board.map((player) => player.payoutMultiple)).toEqual([
      10, 5, 100 / 30, 4, 100 / 15,
    ]);
    const plan = buildPlan('hedge', 726, [10, 20, 30, 25, 15]);
    expect(plan.allocation).toEqual([72, 144, 222, 180, 108]);
    expect(plan.outcomes.map((outcome) => outcome.payout)).toEqual([720, 720, 740, 720, 720]);
    // Fractional rewards are rounded down, so the expected value can be a hair under stake.
    const balanced = buildPlan('balanced', 726, [10, 20, 30, 25, 15]);
    expect(balanced.allocation).toEqual([0, 109, 436, 181, 0]);
    expect(balanced.outcomes.map((outcome) => outcome.payout)).toEqual([0, 545, 1453, 724, 0]);
    expect(balanced.outcomes[3].net).toBe(-2);
    expect(balanced.metrics.expectedPayout).toBeCloseTo(725.9, 8);
  });

  it('uses the new favorite and thresholds on an equal 20% board', () => {
    const odds = [20, 20, 20, 20, 20];
    const plans = buildPlans(726, odds);
    expect(getHedgeLimits(PLAYERS)).toMatchObject({ minTickets: 100, maxDeploy: 2000 });
    expect(getHedgeLimits(createPlayers(odds))).toMatchObject({
      minTickets: 50,
      maxDeploy: 5000,
      impossible: false,
    });
    expect(plans.hedge.allocation).toEqual([146, 145, 145, 145, 145]);
    expect(plans.hedge.outcomes.map((outcome) => outcome.payout)).toEqual([
      730, 725, 725, 725, 725,
    ]);
    expect(plans.balanced.allocation).toEqual([436, 181, 109, 0, 0]);
    expect(plans.safest.allocation).toEqual([726, 0, 0, 0, 0]);
    expect(plans.safest.outcomes[0].payout).toBe(3630);
    expect(pickRecommended(plans)).toBe('balanced');

    const locked = buildPlan('hedge', 49, odds);
    expect(locked.feasible).toBe(false);
    expect(locked.unlockAt).toBe(50);
    const open = buildPlan('hedge', 50, odds);
    expect(open.allocation).toEqual([10, 10, 10, 10, 10]);
    expect(open.outcomes.map((outcome) => outcome.payout)).toEqual([50, 50, 50, 50, 50]);
  });

  it('marks hedge impossible when the caps cannot support an equal payout', () => {
    const odds = [0.5, 0.5, 1, 1, 97];
    const players = createPlayers(odds);
    expect(getHedgeLimits(players)).toMatchObject({
      minTickets: 2000,
      maxDeploy: 1030,
      impossible: true,
    });
    const plans = buildPlans(2000, odds);
    expect(plans.hedge.feasible).toBe(false);
    expect(plans.hedge.unavailableReason).toMatch(/cannot fit these odds/i);
    expect(plans.balanced.feasible).toBe(true);
    expect(plans.jackpot.feasible).toBe(true);
    expect(plans.safest.feasible).toBe(true);
    expect(pickRecommended(plans)).toBe('safest');
    expect(plans.safest.allocation).toEqual([0, 0, 0, 0, 1000]);
    expect(plans.safest.unused).toBe(1000);
  });

  it('recalculates tie notes and the recommendation when odds change', () => {
    const altered = [10, 10, 55, 20, 5];
    const plans = buildPlans(567, altered);
    expect(plans.hedge.feasible).toBe(true);
    expect(plans.hedge.allocation[4]).toBeLessThan(plans.hedge.allocation[0]);
    expect(plans.balanced.feasible).toBe(true);
    expect(plans.safest.allocation).toEqual([0, 0, 567, 0, 0]);
    expect(plans.safest.outcomes[2].payout).toBe(1030);
    const recommendation = pickRecommended(plans);
    expect(recommendation).not.toBeNull();
    expect(plans[recommendation as StrategyId].feasible).toBe(true);
  });

  it('validates the five probabilities as a board that must total 100%', () => {
    expect(validateChancePcts([10, 10, 50, 20, 10])).toEqual({ valid: true, total: 100 });
    const low = validateChancePcts([10, 10, 40, 20, 10]);
    expect(low.valid).toBe(false);
    expect(low.total).toBe(90);
    expect(low.needs).toBe(10);
    expect(low.message).toContain('Add 10%');
    const high = validateChancePcts([10, 10, 60, 20, 10]);
    expect(high.valid).toBe(false);
    expect(high.needs).toBe(-10);
    expect(high.message).toContain('Remove 10%');
    expect(validateChancePcts([0, 10, 60, 20, 10]).valid).toBe(false);
    expect(validateChancePcts([10, 10, 50, 20, 10, 0]).valid).toBe(false);
  });
});

describe('minimums, caps, and boundaries on the default board', () => {
  it('locks the hedge below 100 and opens it at exactly 100 with equal payouts', () => {
    expect(buildPlan('hedge', 99, DEFAULT).feasible).toBe(false);
    expect(buildPlan('hedge', 99, DEFAULT).unlockAt).toBe(100);
    const plan = buildPlan('hedge', 100, DEFAULT);
    expect(plan.feasible).toBe(true);
    expect(plan.allocation).toEqual([10, 10, 50, 20, 10]);
    expect(plan.outcomes.every((outcome) => outcome.payout === 100)).toBe(true);
    expect(plan.metrics.chanceProfitPct).toBe(0);
    expect(plan.metrics.chanceBreakEvenPct).toBe(100);
    expect(plan.metrics.worstReturnPct).toBe(0);
  });

  it('keeps the minimum 10-ticket stake on every funded player', () => {
    const plan = buildPlan('balanced', 50, DEFAULT);
    expect(plan.allocation).toEqual([10, 0, 28, 12, 0]);
    expect(plan.allocation.every((votes) => votes === 0 || votes >= 10)).toBe(true);
    expect(plan.metrics.chanceProfitPct).toBe(80);
  });

  it('caps the perfectly balanced hedge at 2,000 and leaves the surplus unspent', () => {
    const atCap = buildPlan('hedge', 2000, DEFAULT);
    expect(atCap.allocation).toEqual([200, 200, 1000, 400, 200]);
    expect(atCap.unused).toBe(0);
    const overCap = buildPlan('hedge', 2500, DEFAULT);
    expect(overCap.feasible).toBe(true);
    expect(overCap.totalStake).toBe(2000);
    expect(overCap.unused).toBe(500);
    expect(overCap.metrics.expectedPayout).toBe(2000);
    expect(overCap.note).toContain('500 tickets stay');
  });

  it('caps the balanced hedge at 3,000 and leaves the surplus unspent', () => {
    const atCap = buildPlan('balanced', BALANCED_MAX_DEPLOY, DEFAULT);
    expect(atCap.allocation).toEqual([1000, 0, 1000, 1000, 0]);
    expect(atCap.unused).toBe(0);
    const overCap = buildPlan('balanced', 5000, DEFAULT);
    expect(overCap.totalStake).toBe(3000);
    expect(overCap.unused).toBe(2000);
    expect(overCap.allocation.every((votes) => votes <= MAX_PER_PLAYER)).toBe(true);
  });

  it('caps a safest single-bet at 1,000 and leaves the rest in the wallet', () => {
    expect(buildPlan('safest', 1000, DEFAULT).allocation).toEqual([0, 0, 1000, 0, 0]);
    const overCap = buildPlan('safest', 1500, DEFAULT);
    expect(overCap.allocation).toEqual([0, 0, 1000, 0, 0]);
    expect(overCap.unused).toBe(500);
    expect(overCap.note).toContain('500 tickets stay');
  });

  it('does not leave a sub-10-ticket sliver on the next jackpot player', () => {
    const plan = buildPlan('jackpot', 1001, DEFAULT);
    expect(plan.allocation).toEqual([1000, 0, 0, 0, 0]);
    expect(plan.unused).toBe(1);
    expect(plan.note).toContain('1 ticket stays unspent');
    expect(plan.allocation.every((votes) => votes === 0 || votes >= MIN_PER_PLAYER)).toBe(true);
  });

  it('fills bigger jackpot multipliers first when a budget spans players', () => {
    expect(buildPlan('jackpot', 1500, DEFAULT).allocation).toEqual([1000, 500, 0, 0, 0]);
    expect(buildPlan('jackpot', 2500, DEFAULT).allocation).toEqual([1000, 1000, 0, 0, 500]);
    expect(buildPlan('jackpot', 3000, DEFAULT).allocation).toEqual([1000, 1000, 0, 0, 1000]);
    expect(buildPlan('jackpot', 4001, DEFAULT).allocation).toEqual([1000, 1000, 0, 1000, 1000]);
    expect(buildPlan('jackpot', 4001, DEFAULT).unused).toBe(1);
    expect(buildPlan('jackpot', 5000, DEFAULT).allocation).toEqual([
      1000, 1000, 1000, 1000, 1000,
    ]);
  });

  it('reports clear unlock thresholds below the minimum stake', () => {
    expect(buildPlan('balanced', 29, DEFAULT).feasible).toBe(false);
    expect(buildPlan('balanced', 29, DEFAULT).unlockAt).toBe(30);
    expect(buildPlan('jackpot', 9, DEFAULT).feasible).toBe(false);
    expect(buildPlan('safest', 0, DEFAULT).feasible).toBe(false);
    expect(buildPlans(567, [10, 10, 40, 20, 10]).hedge.feasible).toBe(false);
  });

  it('recommends the highest chance-to-profit plan, including at cap boundaries', () => {
    expect(pickRecommended(buildPlans(30, DEFAULT))).toBe('safest');
    expect(pickRecommended(buildPlans(40, DEFAULT))).toBe('safest');
    expect(pickRecommended(buildPlans(41, DEFAULT))).toBe('balanced');
    expect(pickRecommended(buildPlans(567, DEFAULT))).toBe('balanced');
    expect(pickRecommended(buildPlans(726, DEFAULT))).toBe('balanced');
    expect(pickRecommended(buildPlans(1999, DEFAULT))).toBe('hedge');
    expect(pickRecommended(buildPlans(2000, DEFAULT))).toBe('safest');
    expect(pickRecommended(buildPlans(5000, DEFAULT))).toBe('safest');
    for (let tickets = 10; tickets <= 5000; tickets += 1) {
      const plans = buildPlans(tickets, DEFAULT);
      const recommendation = pickRecommended(plans);
      expect(recommendation).not.toBeNull();
      expect(plans[recommendation as StrategyId].feasible).toBe(true);
    }
  });
});

function checkPlanInvariants(
  plan: StrategyPlan,
  players: ReturnType<typeof createPlayers>,
  tickets: number,
): void {
  expect(plan.feasible).toBe(true);
  expect(plan.allocation).toHaveLength(players.length);
  expect(plan.totalStake).toBe(plan.allocation.reduce((a, b) => a + b, 0));
  expect(plan.totalStake).toBeGreaterThanOrEqual(10);
  expect(plan.totalStake + plan.unused).toBe(Math.min(tickets, MAX_TOTAL_TICKETS));

  for (const votes of plan.allocation) {
    expect(votes === 0 || (votes >= MIN_PER_PLAYER && votes <= MAX_PER_PLAYER)).toBe(true);
  }

  expect(plan.outcomes).toHaveLength(players.length);
  let probabilitySum = 0;
  for (let index = 0; index < players.length; index += 1) {
    const player = players[index];
    const outcome = plan.outcomes[index];
    expect(outcome.votes).toBe(plan.allocation[index]);
    expect(outcome.chancePct).toBe(player.chancePct);
    expect(outcome.payout).toBe(Math.floor(plan.allocation[index] * (100 / player.chancePct)));
    expect(outcome.net).toBe(outcome.payout - plan.totalStake);
    expect(outcome.status).toBe(
      outcome.payout > plan.totalStake
        ? 'profit'
        : outcome.payout === plan.totalStake
          ? 'break-even'
          : 'loss',
    );
    probabilitySum += outcome.chancePct;
  }
  expect(probabilitySum).toBeCloseTo(100, 6);
  expect(plan.metrics.expectedPayout).toBeLessThanOrEqual(plan.totalStake + 1e-6);
  expect(plan.metrics.expectedPayout).toBeGreaterThan(plan.totalStake - 0.05 * plan.totalStake);
  expect(
    plan.metrics.chanceProfitPct +
      plan.metrics.chanceBreakEvenPct +
      plan.metrics.chanceLossPct,
  ).toBeCloseTo(100, 6);
  expect(plan.metrics.maxPayout).toBe(Math.max(...plan.outcomes.map((o) => o.payout)));
  expect(plan.metrics.minPayout).toBe(Math.min(...plan.outcomes.map((o) => o.payout)));
}

describe('plan invariants across every legal ticket count', () => {
  it('always respects rules, reconciles tickets, and prices every outcome', () => {
    const defaultPlayers = createPlayers(DEFAULT);
    for (let tickets = 10; tickets <= MAX_TOTAL_TICKETS; tickets += 1) {
      const plans = buildPlans(tickets, DEFAULT);
      for (const id of IDS) {
        const plan = plans[id];
        const shouldBeFeasible =
          id === 'hedge' ? tickets >= 100 : id === 'balanced' ? tickets >= 30 : true;
        expect(plan.feasible).toBe(shouldBeFeasible);
        if (!plan.feasible) {
          expect(plan.unavailableReason).toBeTruthy();
          expect(plan.totalStake).toBe(0);
          continue;
        }
        checkPlanInvariants(plan, defaultPlayers, tickets);
      }
      if (plans.hedge.feasible) expect(plans.hedge.metrics.coveredCount).toBe(5);
    }
  });

  it('keeps the rules stable for custom win-chance boards and fractional multipliers', () => {
    const boards = [
      [20, 20, 20, 20, 20],
      [10, 20, 30, 25, 15],
      [5, 15, 25, 30, 25],
      [25, 20, 20, 20, 15],
      [33.3, 21.7, 18.4, 15.1, 11.5],
      [1, 9, 25, 30, 35],
    ];
    for (const odds of boards) {
      const players = createPlayers(odds);
      for (let tickets = 10; tickets <= MAX_TOTAL_TICKETS; tickets += 53) {
        const plans = buildPlans(tickets, odds);
        for (const id of IDS) {
          const plan = plans[id];
          if (!plan.feasible) continue;
          checkPlanInvariants(plan, players, tickets);
        }
        const recommendation = pickRecommended(plans);
        expect(recommendation).not.toBeNull();
        expect(plans[recommendation as StrategyId].feasible).toBe(true);
      }
    }
  });
});

describe('display formatting and explanation helpers', () => {
  it('formats tickets, chances, percentages, and multiples with a real minus sign', () => {
    expect(formatSignedTickets(7)).toBe('+7');
    expect(formatSignedTickets(-7)).toBe('−7');
    expect(formatSignedTickets(0)).toBe('0');
    expect(formatPercent(80)).toBe('80%');
    expect(formatPercent(12.345)).toBe('12.3%');
    expect(formatPercent(-100)).toBe('−100%');
    expect(formatSignedPercent(-1.2346)).toBe('−1.2%');
    expect(formatSignedPercent(49.911)).toBe('+49.9%');
    expect(formatMultiple(1.0123)).toBe('1.01×');
    expect(formatMultiple(1.5)).toBe('1.5×');
    expect(formatMultiple(2)).toBe('2×');
    expect(formatMultiple(10)).toBe('10×');
    expect(formatMultiple(100 / 3)).toBe('33.33×');
    expect(formatChance(3.3333)).toBe('3.3%');
    expect(formatChance(33.3)).toBe('33.3%');
    expect(formatChance(99.999, 2)).toBe('100%');
  });

  it('explains the chosen plan using the editable board rather than hard-coded players', () => {
    const odds = [5, 15, 20, 25, 35];
    const players = createPlayers(odds);
    const plans = buildPlans(567, odds);
    const hedgeInsight = getPlanInsight(plans.hedge, players);
    expect(hedgeInsight).toContain('Player 5');
    expect(hedgeInsight).toContain('1,000 cap');
    const balancedInsight = getPlanInsight(plans.balanced, players);
    expect(balancedInsight).toContain('Player 5');
    expect(balancedInsight).toContain('Player 4');
    expect(balancedInsight).toContain('Player 3');
    expect(balancedInsight).toContain('Player 2 and Player 1 are left uncovered');
    const jackpotInsight = getPlanInsight(plans.jackpot, players);
    expect(jackpotInsight).toContain('Player 1');
    expect(jackpotInsight).toContain('20×');
    const safestInsight = getPlanInsight(plans.safest, players);
    expect(safestInsight).toContain('Player 5');
    expect(safestInsight).toContain('35%');
  });

  it('returns the right metadata for each strategy', () => {
    for (const id of IDS) expect(getStrategyMeta(id).id).toBe(id);
  });
});
