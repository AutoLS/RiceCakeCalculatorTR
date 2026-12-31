import {
  Check,
  Copy,
  Info,
  Sparkles,
  Star,
  TriangleAlert,
} from 'lucide-react';
import {
  formatChance,
  formatMultiple,
  formatSignedPercent,
  formatSignedTickets,
  formatTickets,
  getPlanInsight,
  getStrategyMeta,
  type Player,
  type StrategyPlan,
} from '../lib/calculator';

export type CopyState = 'idle' | 'copied' | 'error';

interface ResultsPanelProps {
  plan: StrategyPlan | null;
  players: Player[] | null;
  tickets: number;
  recommended: boolean;
  errorMessage?: string;
  copyState: CopyState;
  onCopy: () => void;
}

export function ResultsPanel({
  plan,
  players,
  tickets,
  recommended,
  errorMessage,
  copyState,
  onCopy,
}: ResultsPanelProps) {
  if (!plan || !players) {
    return (
      <section className="results-panel is-error" aria-label="Selected plan status">
        <div className="results-error">
          <span className="results-error-icon" aria-hidden="true">
            <TriangleAlert size={21} strokeWidth={2.4} />
          </span>
          <div>
            <span className="results-kicker">Selected plan</span>
            <h2 id="plan-title">Check your numbers</h2>
            <p>{errorMessage ?? 'Fix the inputs on the board and the payouts will appear here.'}</p>
          </div>
        </div>
      </section>
    );
  }

  const meta = getStrategyMeta(plan.id);
  const copyLabel =
    copyState === 'copied' ? 'Copied!' : copyState === 'error' ? 'Copy failed' : 'Copy';

  return (
    <section className="results-panel" aria-label="Selected plan and payouts">
      <header className="results-head">
        <div className="results-title">
          <span className="results-kicker">Selected plan</span>
          <h2 id="plan-title">{meta.title}</h2>
        </div>
        <div className="results-actions">
          {recommended && (
            <span
              className="results-pick"
              title="Feasible plan with the highest modeled chance of finishing ahead"
            >
              <Star size={10} fill="currentColor" strokeWidth={2} aria-hidden="true" />
              Top pick
            </span>
          )}
          <button
            type="button"
            className="copy-button"
            onClick={onCopy}
            aria-label="Copy this plan as text"
          >
            {copyState === 'copied' ? (
              <Check size={14} strokeWidth={2.7} aria-hidden="true" />
            ) : (
              <Copy size={13} strokeWidth={2.4} aria-hidden="true" />
            )}
            <span aria-live="polite">{copyLabel}</span>
          </button>
        </div>
      </header>

      <p className="plan-insight">
        <Sparkles size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>{getPlanInsight(plan, players)}</span>
      </p>

      {plan.note && (
        <p className="plan-note" role="note">
          <Info size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>{plan.note}</span>
        </p>
      )}

      <ul className="outcome-list" aria-label="Payout if each player wins">
        {plan.outcomes.map((outcome) => (
          <li
            className={`outcome-row status-${outcome.status} ${
              outcome.votes === 0 ? 'is-unfunded' : ''
            }`}
            key={outcome.playerId}
          >
            <div className="outcome-player">
              <span className="outcome-number" aria-hidden="true">
                {outcome.playerId}
              </span>
              <span className="outcome-name">
                <strong>{outcome.name} wins</strong>
                <small>
                  {formatChance(outcome.chancePct, 2)} chance ·{' '}
                  {outcome.votes > 0 ? `${formatTickets(outcome.votes)} votes` : 'not backed'}
                </small>
              </span>
            </div>
            <div className="outcome-back">
              <strong>{formatTickets(outcome.payout)}</strong>
              <small>back</small>
            </div>
            <span className={`outcome-net ${outcome.status}`}>
              {formatSignedTickets(outcome.net)}
            </span>
          </li>
        ))}
      </ul>

      <div className="result-metrics">
        <div>
          <span>Chance ahead</span>
          <strong className={plan.metrics.chanceProfitPct > 0 ? 'is-positive' : ''}>
            {formatChance(plan.metrics.chanceProfitPct)}
          </strong>
        </div>
        <div>
          <span>Max return</span>
          <strong>{formatMultiple(plan.metrics.maxReturnMultiple)}</strong>
        </div>
        <div>
          <span>Worst case</span>
          <strong className={plan.metrics.worstReturnPct < 0 ? 'is-negative' : ''}>
            {formatSignedPercent(plan.metrics.worstReturnPct)}
          </strong>
        </div>
      </div>

      <div className="result-foot">
        <span>
          <strong>{formatTickets(plan.totalStake)}</strong> staked of {formatTickets(tickets)}
          {plan.unused > 0 ? ` · ${formatTickets(plan.unused)} kept in wallet` : ''}
        </span>
        <span title="Expected payout at the board's fair odds, before rounding">
          Expected back <strong>{formatTickets(Math.round(plan.metrics.expectedPayout))}</strong>
        </span>
      </div>
    </section>
  );
}
