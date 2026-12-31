import {
  ArrowRight,
  Check,
  CircleAlert,
  Info,
  Minus,
  Plus,
  Sparkles,
  Star,
  Ticket,
  TriangleAlert,
} from 'lucide-react';
import {
  MAX_TOTAL_TICKETS,
  MIN_TICKETS,
  formatChance,
  formatMultiple,
  formatTickets,
  type StrategyMeta,
  type StrategyPlan,
} from '../lib/calculator';

const PRESETS = [100, 500, 1000] as const;

interface TicketBoxProps {
  value: string;
  numeric: number | null;
  valid: boolean;
  error?: string;
  onChange: (raw: string) => void;
  onStep: (delta: number) => void;
  onPreset: (value: number) => void;
}

export function TicketBox({
  value,
  numeric,
  valid,
  error,
  onChange,
  onStep,
  onPreset,
}: TicketBoxProps) {
  const minusDisabled = numeric !== null && numeric <= MIN_TICKETS;
  const plusDisabled = numeric !== null && numeric >= MAX_TOTAL_TICKETS;

  return (
    <section className={`ticket-panel ${!valid ? 'has-error' : ''}`} aria-labelledby="wallet-title">
      <div className="ticket-panel-head">
        <h2 id="wallet-title">
          <Ticket size={16} strokeWidth={2.5} aria-hidden="true" />
          持有投票券
          <small>Your tickets</small>
        </h2>
        <span className="ticket-panel-badge">
          <Info size={11} strokeWidth={2.3} aria-hidden="true" />
          3 entries / day
        </span>
      </div>

      <div className="ticket-control">
        <button
          type="button"
          className="ticket-step"
          disabled={minusDisabled}
          aria-label="Decrease tickets by 10"
          onClick={() => onStep(-10)}
        >
          <Minus size={20} strokeWidth={3} aria-hidden="true" />
        </button>

        <div className="ticket-number-wrap">
          <input
            className="ticket-input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            aria-label="Number of tickets you have"
            aria-describedby="ticket-hint"
            aria-invalid={!valid}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                onStep(10);
              } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                onStep(-10);
              } else if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }}
          />
          <span className="ticket-unit" aria-hidden="true">
            tickets
          </span>
        </div>

        <button
          type="button"
          className="ticket-step"
          disabled={plusDisabled}
          aria-label="Increase tickets by 10"
          onClick={() => onStep(10)}
        >
          <Plus size={20} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>

      <div className="ticket-panel-foot">
        <span id="ticket-hint" className="ticket-hint">
          10–5,000 per round
        </span>
        <span className="ticket-presets" role="group" aria-label="Ticket presets">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`ticket-preset ${value === String(preset) ? 'is-active' : ''}`}
              aria-pressed={value === String(preset)}
              title={`Use ${formatTickets(preset)} tickets`}
              onClick={() => onPreset(preset)}
            >
              {formatTickets(preset)}
            </button>
          ))}
        </span>
      </div>

      {!valid && (
        <p className="ticket-error" role="alert">
          <CircleAlert size={13} strokeWidth={2.5} aria-hidden="true" />
          {error}
        </p>
      )}
    </section>
  );
}

interface BestPickCardProps {
  inputsValid: boolean;
  errorMessage?: string;
  meta: StrategyMeta | null;
  plan: StrategyPlan | null;
  showing: boolean;
  onShow: () => void;
}

export function BestPickCard({
  inputsValid,
  errorMessage,
  meta,
  plan,
  showing,
  onShow,
}: BestPickCardProps) {
  if (!inputsValid || !meta || !plan) {
    return (
      <section className="best-pick is-invalid" aria-label="Best bet status">
        <div className="best-invalid-icon" aria-hidden="true">
          <TriangleAlert size={19} strokeWidth={2.4} />
        </div>
        <div>
          <span className="best-kicker">Best bet for your numbers</span>
          <h2 id="best-pick-title">Can&apos;t pick yet</h2>
          <p>{errorMessage ?? 'Fix the inputs on the board to see a recommendation.'}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="best-pick" aria-label="Best bet for your numbers">
      <div className="best-head">
        <span className="best-star" aria-hidden="true">
          <Sparkles size={17} strokeWidth={2.4} />
        </span>
        <span className="best-kicker">Best bet for your numbers</span>
        <span
          className="best-ribbon"
          title="Feasible plan with the highest modeled chance of finishing ahead"
        >
          <Star size={9} fill="currentColor" strokeWidth={2} aria-hidden="true" />
          Top pick
        </span>
      </div>

      <h2 id="best-pick-title">{meta.title}</h2>
      <p className="best-line">
        <strong>{formatChance(plan.metrics.chanceProfitPct)} chance to finish ahead</strong>
        <span aria-hidden="true"> · </span>
        up to <strong>{formatMultiple(plan.metrics.maxReturnMultiple)}</strong> back.
      </p>

      <button
        type="button"
        className={`best-show ${showing ? 'is-showing' : ''}`}
        disabled={showing}
        onClick={onShow}
      >
        {showing ? (
          <>
            <Check size={15} strokeWidth={2.8} aria-hidden="true" />
            Showing this plan
          </>
        ) : (
          <>
            Show {meta.shortName} plan
            <ArrowRight size={15} strokeWidth={2.6} aria-hidden="true" />
          </>
        )}
      </button>
    </section>
  );
}
