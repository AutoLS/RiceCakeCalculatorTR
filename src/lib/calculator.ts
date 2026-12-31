export const MIN_TICKETS = 10;
export const MIN_PER_PLAYER = 10;
export const MAX_PER_PLAYER = 1000;
export const MAX_TOTAL_TICKETS = 5000;
export const BALANCED_MIN_TICKETS = 30;
export const BALANCED_MAX_DEPLOY = 3000;

/** The game board shown in the reference screenshot. */
export const DEFAULT_CHANCE_PCTS = [10, 10, 50, 20, 10] as const;

export interface Player {
  id: number;
  name: string;
  boardName: string;
  chancePct: number;
  payoutMultiple: number;
}

export const PLAYER_META = [
  { id: 1, name: 'Player 1', boardName: '1號選手' },
  { id: 2, name: 'Player 2', boardName: '2號選手' },
  { id: 3, name: 'Player 3', boardName: '3號選手' },
  { id: 4, name: 'Player 4', boardName: '4號選手' },
  { id: 5, name: 'Player 5', boardName: '5號選手' },
] as const;

export interface ProbabilityValidation {
  valid: boolean;
  total: number;
  message?: string;
  /** Signed number of percentage points still needed to reach 100%. */
  needs?: number;
}

export interface HedgeLimits {
  minTickets: number;
  maxDeploy: number;
  impossible: boolean;
}

export type StrategyId = 'hedge' | 'balanced' | 'jackpot' | 'safest';
export type OutcomeStatus = 'profit' | 'break-even' | 'loss';

export interface StrategyMeta {
  id: StrategyId;
  index: string;
  shortName: string;
  title: string;
  kicker: string;
  description: string;
  bestFor: string;
}

export const STRATEGIES: readonly StrategyMeta[] = [
  {
    id: 'hedge',
    index: '01',
    shortName: 'Zero-Risk',
    title: 'Zero-Risk Hedge',
    kicker: 'Guaranteed payout · covers all 5',
    description:
      'Mirror the win chances across every contender for nearly the same payout, whoever wins.',
    bestFor: 'Steady returns, all five covered',
  },
  {
    id: 'balanced',
    index: '02',
    shortName: 'Balanced',
    title: 'Balanced Hedge',
    kicker: 'Higher chance of a big win',
    description:
      'Back the three likeliest winners at a 60 : 25 : 15 split. More ways to finish ahead, with a bigger payout kicker.',
    bestFor: 'The best shot at finishing ahead',
  },
  {
    id: 'jackpot',
    index: '03',
    shortName: 'Jackpot',
    title: 'Maximum Jackpot',
    kicker: 'Highest risk · highest reward',
    description:
      'Fill the biggest payout multipliers first. One winner means a headline payout; otherwise, it is a miss.',
    bestFor: 'A swing at the headline payout',
  },
  {
    id: 'safest',
    index: '04',
    shortName: 'Single-Bet',
    title: 'Safest Single-Bet',
    kicker: 'Highest win probability',
    description:
      'Put it all on the single most likely winner. The best hit rate you can get from one player.',
    bestFor: 'The safest one-player shot',
  },
] as const;

export interface PlanOutcome {
  playerId: number;
  name: string;
  boardName: string;
  chancePct: number;
  votes: number;
  payoutMultiple: number;
  payout: number;
  net: number;
  netPct: number;
  status: OutcomeStatus;
}

export interface PlanMetrics {
  expectedPayout: number;
  expectedNet: number;
  chanceProfitPct: number;
  chanceBreakEvenPct: number;
  chanceLossPct: number;
  chanceFullLossPct: number;
  chanceAnyReturnPct: number;
  coveredCount: number;
  maxPayout: number;
  minPayout: number;
  maxNet: number;
  minNet: number;
  maxReturnMultiple: number;
  worstReturnPct: number;
  bestReturnPct: number;
}

export interface StrategyPlan {
  id: StrategyId;
  feasible: boolean;
  unavailableReason?: string;
  unlockAt?: number;
  allocation: number[];
  totalStake: number;
  unused: number;
  outcomes: PlanOutcome[];
  metrics: PlanMetrics;
  note?: string;
}

const ZERO_METRICS: PlanMetrics = {
  expectedPayout: 0,
  expectedNet: 0,
  chanceProfitPct: 0,
  chanceBreakEvenPct: 0,
  chanceLossPct: 0,
  chanceFullLossPct: 0,
  chanceAnyReturnPct: 0,
  coveredCount: 0,
  maxPayout: 0,
  minPayout: 0,
  maxNet: 0,
  minNet: 0,
  maxReturnMultiple: 0,
  worstReturnPct: 0,
  bestReturnPct: 0,
};

const EPSILON = 1e-9;
const CHANCE_EPSILON = 1e-7;

function cleanFloat(value: number): number {
  return Math.round(value * 1e9) / 1e9;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function formatCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

function ticketVerb(value: number): string {
  return Math.abs(value) === 1 ? 'ticket stays' : 'tickets stay';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Invalid input.';
}

function ticketNounPhrase(value: number): string {
  return `${formatCount(value)} ${ticketVerb(value)}`;
}

export function formatTickets(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatChance(value: number, digits = 1): string {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  if (Number.isInteger(rounded)) return `${rounded.toFixed(0)}%`;
  return `${rounded.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '')}%`;
}

export function formatPercent(value: number, digits = 1): string {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  const fixed = Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(digits);
  return `${fixed.replace('-', '−')}%`;
}

export function formatSignedPercent(value: number, digits = 1): string {
  if (Math.abs(value) < 0.05) return '0%';
  const fixed = formatPercent(Math.abs(value), digits);
  return `${value > 0 ? '+' : '−'}${fixed}`;
}

export function formatSignedTickets(value: number): string {
  if (value === 0) return '0';
  return `${value > 0 ? '+' : '−'}${formatTickets(Math.abs(value))}`;
}

export function formatMultiple(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}×`;
}

export function validateChancePcts(chancePcts: readonly number[]): ProbabilityValidation {
  if (chancePcts.length !== PLAYER_META.length) {
    return {
      valid: false,
      total: 0,
      message: 'Enter a win chance for all five players.',
    };
  }

  const total = cleanFloat(sum(chancePcts));
  if (chancePcts.some((chance) => !Number.isFinite(chance) || chance <= 0)) {
    return {
      valid: false,
      total: Number.isFinite(total) ? total : 0,
      message: 'Every player needs a win chance above 0%.',
      needs: cleanFloat(100 - total),
    };
  }

  if (Math.abs(total - 100) > 0.01) {
    const needs = cleanFloat(100 - total);
    const adjustment =
      needs > 0
        ? `Add ${formatChance(needs, 2)} to the board.`
        : `Remove ${formatChance(Math.abs(needs), 2)} from the board.`;
    return {
      valid: false,
      total,
      message: `Win chances total ${formatChance(total, 2)} — they must equal 100%. ${adjustment}`,
      needs,
    };
  }

  return { valid: true, total };
}

export function createPlayers(chancePcts: readonly number[] = DEFAULT_CHANCE_PCTS): Player[] {
  if (chancePcts.length !== PLAYER_META.length) {
    throw new Error('A board needs one win chance for each of the five players.');
  }
  return PLAYER_META.map((meta, index) => {
    const chancePct = chancePcts[index];
    if (!Number.isFinite(chancePct) || chancePct <= 0) {
      throw new Error('Every player needs a win chance above 0%.');
    }
    return {
      ...meta,
      chancePct,
      payoutMultiple: 100 / chancePct,
    };
  });
}

/** The default board from the 2026 Rice Cake Cup screenshot. */
export const PLAYERS: readonly Player[] = createPlayers(DEFAULT_CHANCE_PCTS);

export function getHedgeLimits(players: readonly Player[]): HedgeLimits {
  const minChance = Math.min(...players.map((player) => player.chancePct));
  const maxChance = Math.max(...players.map((player) => player.chancePct));
  const minTickets = Math.ceil(10 / (minChance / 100) - EPSILON);
  const maxDeploy = Math.floor(1000 / (maxChance / 100) + EPSILON);
  return {
    minTickets,
    maxDeploy,
    impossible: maxDeploy < minTickets,
  };
}

function emptyPlan(id: StrategyId, unavailableReason: string, unlockAt?: number): StrategyPlan {
  return {
    id,
    feasible: false,
    unavailableReason,
    unlockAt,
    allocation: PLAYER_META.map(() => 0),
    totalStake: 0,
    unused: 0,
    outcomes: [],
    metrics: { ...ZERO_METRICS },
  };
}

/**
 * Integer, bounded proportional apportionment.
 * Shares are recalculated as players hit the floor or ceiling, so the total is
 * always assigned exactly while the 10 / 1,000 limits are respected.
 */
function boundedApportion(
  total: number,
  weights: readonly number[],
  order: readonly number[],
  min = MIN_PER_PLAYER,
  max = MAX_PER_PLAYER,
): number[] {
  const n = weights.length;
  if (total < n * min) {
    throw new Error('Allocation total is below the required minimum.');
  }

  const allocations = new Array<number>(n).fill(0);
  let remaining = total;
  let active = weights.map((_, index) => index);

  while (active.length > 0) {
    const weightSum = sum(active.map((index) => weights[index]));
    if (weightSum <= 0) {
      throw new Error('Allocation weights must be positive.');
    }

    const tooSmall = active.filter(
      (index) => (remaining * weights[index]) / weightSum < min - EPSILON,
    );
    if (tooSmall.length > 0) {
      for (const index of tooSmall) {
        allocations[index] = min;
        remaining -= min;
      }
      active = active.filter((index) => !tooSmall.includes(index));
      continue;
    }

    const tooLarge = active.filter(
      (index) => (remaining * weights[index]) / weightSum > max + EPSILON,
    );
    if (tooLarge.length > 0) {
      for (const index of tooLarge) {
        allocations[index] = max;
        remaining -= max;
      }
      active = active.filter((index) => !tooLarge.includes(index));
      continue;
    }

    const quotas = active.map((index) => (remaining * weights[index]) / weightSum);
    const floors = quotas.map((quota) => Math.floor(quota + EPSILON));
    active.forEach((index, activeIndex) => {
      allocations[index] = floors[activeIndex];
    });

    let left = remaining - sum(floors);
    const ranked = active
      .map((index, activeIndex) => ({
        index,
        remainder: quotas[activeIndex] - floors[activeIndex],
        priority: order.indexOf(index),
      }))
      .sort((a, b) => b.remainder - a.remainder || a.priority - b.priority);

    for (const candidate of ranked) {
      if (left <= 0) break;
      if (allocations[candidate.index] < max) {
        allocations[candidate.index] += 1;
        left -= 1;
      }
    }

    for (const index of active) {
      if (allocations[index] < min) allocations[index] = min;
    }

    remaining = total - sum(allocations);
    if (remaining !== 0) {
      throw new Error('Allocation rounding did not reconcile.');
    }
    break;
  }

  return allocations;
}

function finalizePlan(
  id: StrategyId,
  allocation: readonly number[],
  available: number,
  players: readonly Player[],
  note?: string,
): StrategyPlan {
  const totalStake = sum(allocation);
  const unused = available - totalStake;

  if (totalStake <= 0) {
    return emptyPlan(id, 'At least 10 tickets are needed to place a bet.');
  }

  const outcomes: PlanOutcome[] = players.map((player, index) => {
    const votes = allocation[index] ?? 0;
    // The event rounds fractional rewards down.
    const payout = Math.floor(votes * player.payoutMultiple + EPSILON);
    const net = payout - totalStake;
    const netPct = cleanFloat((net / totalStake) * 100);
    const status: OutcomeStatus = net > 0 ? 'profit' : net === 0 ? 'break-even' : 'loss';
    return {
      playerId: player.id,
      name: player.name,
      boardName: player.boardName,
      chancePct: player.chancePct,
      votes,
      payoutMultiple: player.payoutMultiple,
      payout,
      net,
      netPct,
      status,
    };
  });

  const probability = (predicate: (outcome: PlanOutcome) => boolean): number =>
    cleanFloat(
      outcomes.reduce(
        (total, outcome) => total + (predicate(outcome) ? outcome.chancePct / 100 : 0),
        0,
      ) * 100,
    );

  const payouts = outcomes.map((outcome) => outcome.payout);
  const maxPayout = Math.max(...payouts);
  const minPayout = Math.min(...payouts);
  const expectedPayout = cleanFloat(
    outcomes.reduce((total, outcome) => total + (outcome.chancePct / 100) * outcome.payout, 0),
  );

  const metrics: PlanMetrics = {
    expectedPayout,
    expectedNet: cleanFloat(expectedPayout - totalStake),
    chanceProfitPct: probability((outcome) => outcome.payout > totalStake),
    chanceBreakEvenPct: probability((outcome) => outcome.payout === totalStake),
    chanceLossPct: probability((outcome) => outcome.payout < totalStake),
    chanceFullLossPct: probability((outcome) => outcome.payout === 0),
    chanceAnyReturnPct: probability((outcome) => outcome.payout > 0),
    coveredCount: outcomes.filter((outcome) => outcome.payout > 0).length,
    maxPayout,
    minPayout,
    maxNet: maxPayout - totalStake,
    minNet: minPayout - totalStake,
    maxReturnMultiple: cleanFloat(maxPayout / totalStake),
    worstReturnPct: cleanFloat(((minPayout - totalStake) / totalStake) * 100),
    bestReturnPct: cleanFloat(((maxPayout - totalStake) / totalStake) * 100),
  };

  return {
    id,
    feasible: true,
    allocation: [...allocation],
    totalStake,
    unused,
    outcomes,
    metrics,
    note,
  };
}

function byChanceThenId(a: Player, b: Player): number {
  return b.chancePct - a.chancePct || a.id - b.id;
}

function hedgePlan(tickets: number, players: readonly Player[]): StrategyPlan {
  const limits = getHedgeLimits(players);
  if (limits.impossible) {
    return emptyPlan(
      'hedge',
      'An equal-payout hedge cannot fit these odds under the 10–1,000 ticket caps.',
    );
  }
  if (tickets < limits.minTickets) {
    return emptyPlan(
      'hedge',
      `Needs ${formatCount(limits.minTickets)} tickets to equalise payouts across all five at these odds.`,
      limits.minTickets,
    );
  }

  const deployable = Math.min(tickets, limits.maxDeploy);
  const pcts = players.map((player) => player.chancePct);
  const minChance = Math.min(...pcts);
  const pMin = minChance / 100;

  // Anchor the least likely player at floor(deployable × its win chance), then
  // scale every other stake from the same target payout. On the default board
  // and 567 tickets this is the brief's 56 / 56 / 280 / 112 / 56 base, with the
  // 7-ticket rounding remainder sent to the favorite for 56 / 56 / 287 / 112 / 56.
  const anchor = Math.floor(deployable * pMin + EPSILON);
  const targetPayout = anchor / pMin;
  const allocation = players.map((player) =>
    Math.max(
      MIN_PER_PLAYER,
      Math.floor(targetPayout * (player.chancePct / 100) + EPSILON),
    ),
  );

  const favoriteIndex = [...players.keys()].sort((a, b) =>
    byChanceThenId(players[a], players[b]),
  )[0];

  let remainder = deployable - sum(allocation);
  const favoriteTopUp = Math.max(
    0,
    Math.min(remainder, MAX_PER_PLAYER - allocation[favoriteIndex]),
  );
  allocation[favoriteIndex] += favoriteTopUp;
  remainder -= favoriteTopUp;

  // Near the per-player cap, place the last rounding tickets where they keep
  // the resulting payouts closest together.
  while (remainder > 0) {
    let bestIndex = -1;
    let bestNextPayout = Number.POSITIVE_INFINITY;
    for (let index = 0; index < players.length; index += 1) {
      if (allocation[index] >= MAX_PER_PLAYER) continue;
      const nextPayout = Math.floor(
        (allocation[index] + 1) * players[index].payoutMultiple + EPSILON,
      );
      if (nextPayout < bestNextPayout) {
        bestNextPayout = nextPayout;
        bestIndex = index;
      }
    }
    if (bestIndex === -1) {
      throw new Error('Hedge allocation had no room for its rounding remainder.');
    }
    allocation[bestIndex] += 1;
    remainder -= 1;
  }

  if (allocation.some((votes) => votes > MAX_PER_PLAYER)) {
    throw new Error('Hedge allocation exceeded the per-player cap.');
  }

  const note =
    tickets > deployable
      ? `A perfectly balanced hedge tops out at ${formatCount(limits.maxDeploy)} tickets at these odds under the ${formatCount(MAX_PER_PLAYER)}-per-player cap. ${ticketNounPhrase(tickets - deployable)} in your wallet.`
      : undefined;

  return finalizePlan('hedge', allocation, tickets, players, note);
}

function balancedPlan(tickets: number, players: readonly Player[]): StrategyPlan {
  if (tickets < BALANCED_MIN_TICKETS) {
    return emptyPlan(
      'balanced',
      `Needs ${BALANCED_MIN_TICKETS} tickets — this mix backs three players with the 10-ticket minimum.`,
      BALANCED_MIN_TICKETS,
    );
  }

  const ranked = [...players].sort(byChanceThenId);
  const active = ranked.slice(0, 3);
  const weights = [0.6, 0.25, 0.15];
  const deployable = Math.min(tickets, BALANCED_MAX_DEPLOY);
  const activeAllocation = boundedApportion(
    deployable,
    weights,
    [0, 1, 2],
    MIN_PER_PLAYER,
    MAX_PER_PLAYER,
  );

  const allocation = players.map(() => 0);
  active.forEach((player, activeIndex) => {
    const playerIndex = players.findIndex((candidate) => candidate.id === player.id);
    allocation[playerIndex] = activeAllocation[activeIndex];
  });

  const notes: string[] = [];
  if (tickets > deployable) {
    notes.push(
      `This three-player mix tops out at ${formatCount(BALANCED_MAX_DEPLOY)} tickets under the ${formatCount(MAX_PER_PLAYER)}-per-player cap. ${ticketNounPhrase(tickets - deployable)} in your wallet.`,
    );
  }

  const tiedForThird = ranked.filter(
    (player) => Math.abs(player.chancePct - active[2].chancePct) < CHANCE_EPSILON,
  );
  if (tiedForThird.length > 1) {
    const tiedNames = tiedForThird.map((player) => player.name).join(', ');
    notes.push(
      `${tiedNames} are tied at ${formatChance(active[2].chancePct)}, so the lowest-numbered player gets the kicker.`,
    );
  }

  return finalizePlan(
    'balanced',
    allocation,
    tickets,
    players,
    notes.length ? notes.join(' ') : undefined,
  );
}

function jackpotPlan(tickets: number, players: readonly Player[]): StrategyPlan {
  if (tickets < MIN_TICKETS) {
    return emptyPlan(
      'jackpot',
      `Needs ${MIN_TICKETS} tickets — the event minimum per backed player.`,
      MIN_TICKETS,
    );
  }

  const ranked = [...players].sort(
    (a, b) => b.payoutMultiple - a.payoutMultiple || a.id - b.id,
  );
  const allocation = players.map(() => 0);
  let remaining = tickets;

  for (const player of ranked) {
    if (remaining < MIN_PER_PLAYER) break;
    const take = Math.min(MAX_PER_PLAYER, remaining);
    allocation[player.id - 1] = take;
    remaining -= take;
  }

  const used = sum(allocation);
  const unused = tickets - used;
  const notes: string[] = [];
  if (unused > 0) {
    notes.push(
      `The next player needs at least ${MIN_PER_PLAYER} tickets, so ${formatCount(unused)} ${ticketVerb(unused)} unspent.`,
    );
  }

  const topPayout = ranked[0].payoutMultiple;
  const firstTied = ranked.filter(
    (player) => Math.abs(player.payoutMultiple - topPayout) < CHANCE_EPSILON,
  );
  if (firstTied.length > 1) {
    const tiedNames = firstTied.map((player) => player.name).join(', ');
    notes.push(
      `${tiedNames} share the top ${formatMultiple(topPayout)} multiplier; the lowest-numbered player is funded first.`,
    );
  }

  return finalizePlan(
    'jackpot',
    allocation,
    tickets,
    players,
    notes.length ? notes.join(' ') : undefined,
  );
}

function safestPlan(tickets: number, players: readonly Player[]): StrategyPlan {
  if (tickets < MIN_TICKETS) {
    return emptyPlan(
      'safest',
      `Needs ${MIN_TICKETS} tickets — the event minimum per backed player.`,
      MIN_TICKETS,
    );
  }

  const favorite = [...players].sort(byChanceThenId)[0];
  const used = Math.min(tickets, MAX_PER_PLAYER);
  const allocation = players.map(() => 0);
  allocation[favorite.id - 1] = used;

  const note =
    tickets > used
      ? `A single bet can carry at most ${formatCount(MAX_PER_PLAYER)} tickets, so ${ticketNounPhrase(tickets - used)} in your wallet.`
      : undefined;

  return finalizePlan('safest', allocation, tickets, players, note);
}

function invalidProbabilityPlans(message: string): Record<StrategyId, StrategyPlan> {
  return {
    hedge: emptyPlan('hedge', message),
    balanced: emptyPlan('balanced', message),
    jackpot: emptyPlan('jackpot', message),
    safest: emptyPlan('safest', message),
  };
}

export function buildPlan(
  id: StrategyId,
  tickets: number,
  chancePcts: readonly number[] = DEFAULT_CHANCE_PCTS,
): StrategyPlan {
  const probabilityCheck = validateChancePcts(chancePcts);
  if (!probabilityCheck.valid) {
    return emptyPlan(id, probabilityCheck.message ?? 'Check the win chances.');
  }
  if (!Number.isFinite(tickets) || !Number.isInteger(tickets)) {
    return emptyPlan(id, 'Enter a whole number of tickets.');
  }
  if (tickets < MIN_TICKETS) {
    return emptyPlan(
      id,
      `At least ${MIN_TICKETS} tickets are needed for a valid bet.`,
      MIN_TICKETS,
    );
  }

  let players: Player[];
  try {
    players = createPlayers(chancePcts);
  } catch (error) {
    return emptyPlan(id, errorMessage(error));
  }

  const capped = Math.min(tickets, MAX_TOTAL_TICKETS);
  switch (id) {
    case 'hedge':
      return hedgePlan(capped, players);
    case 'balanced':
      return balancedPlan(capped, players);
    case 'jackpot':
      return jackpotPlan(capped, players);
    case 'safest':
      return safestPlan(capped, players);
  }
}

export function buildPlans(
  tickets: number,
  chancePcts: readonly number[] = DEFAULT_CHANCE_PCTS,
): Record<StrategyId, StrategyPlan> {
  const probabilityCheck = validateChancePcts(chancePcts);
  if (!probabilityCheck.valid) {
    return invalidProbabilityPlans(probabilityCheck.message ?? 'Check the win chances.');
  }

  const safeTickets =
    Number.isFinite(tickets) && Number.isInteger(tickets)
      ? Math.min(Math.max(tickets, 0), MAX_TOTAL_TICKETS)
      : 0;

  return {
    hedge: buildPlan('hedge', safeTickets, chancePcts),
    balanced: buildPlan('balanced', safeTickets, chancePcts),
    jackpot: buildPlan('jackpot', safeTickets, chancePcts),
    safest: buildPlan('safest', safeTickets, chancePcts),
  };
}

/**
 * The tool's "top pick" is the feasible plan with the highest modeled chance
 * of finishing ahead. Ties prefer more paying outcomes, then fewer full-loss
 * outcomes, then the earlier strategy in the list.
 */
export function pickRecommended(
  plans: Record<StrategyId, StrategyPlan>,
): StrategyId | null {
  const feasible = STRATEGIES.map((strategy) => plans[strategy.id]).filter(
    (plan) => plan.feasible,
  );
  if (feasible.length === 0) return null;

  feasible.sort(
    (a, b) =>
      b.metrics.chanceProfitPct - a.metrics.chanceProfitPct ||
      b.metrics.chanceAnyReturnPct - a.metrics.chanceAnyReturnPct ||
      a.metrics.chanceFullLossPct - b.metrics.chanceFullLossPct ||
      STRATEGIES.findIndex((strategy) => strategy.id === a.id) -
        STRATEGIES.findIndex((strategy) => strategy.id === b.id),
  );
  return feasible[0].id;
}

export function getStrategyMeta(id: StrategyId): StrategyMeta {
  const meta = STRATEGIES.find((strategy) => strategy.id === id);
  if (!meta) throw new Error(`Unknown strategy: ${id}`);
  return meta;
}

export function getPlanInsight(plan: StrategyPlan, players: readonly Player[]): string {
  const { allocation } = plan;
  switch (plan.id) {
    case 'hedge': {
      const favorite = [...players].sort(byChanceThenId)[0];
      return `To equalise payouts, votes follow win chance — more on the favorite, less on the longshots. Spare rounding votes go to ${favorite.name}, or to whichever slot keeps payouts closest if the favorite hits the 1,000 cap.`;
    }
    case 'balanced': {
      const ranked = [...players].sort(byChanceThenId);
      const active = ranked.slice(0, 3);
      const funded = active
        .map((player) => `${player.name} (${formatTickets(allocation[player.id - 1])})`)
        .join(', ');
      const uncovered = ranked
        .slice(3)
        .map((player) => player.name)
        .join(' and ');
      return `Starts from a 60 : 25 : 15 split across the three likeliest winners. With your tickets: ${funded}. ${uncovered} are left uncovered.`;
    }
    case 'jackpot': {
      const funded = players
        .filter((player) => allocation[player.id - 1] > 0)
        .map(
          (player) =>
            `${player.name} (${formatTickets(allocation[player.id - 1])} at ${formatMultiple(player.payoutMultiple)})`,
        )
        .join(', ');
      return `Every ticket chases the biggest available multiplier first: ${funded}.`;
    }
    case 'safest': {
      const favorite = [...players].sort(byChanceThenId)[0];
      return `All the money rides on ${favorite.name}, the highest win chance at ${formatChance(favorite.chancePct)}. A ${formatMultiple(favorite.payoutMultiple)} payout needs that player to win; otherwise the stake is gone.`;
    }
  }
}
