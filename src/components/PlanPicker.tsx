import type { LucideIcon } from 'lucide-react';
import {
  Check,
  LockKeyhole,
  Rocket,
  Scale,
  ShieldCheck,
  Star,
  Target,
} from 'lucide-react';
import {
  STRATEGIES,
  formatChance,
  formatMultiple,
  formatTickets,
  type StrategyId,
  type StrategyPlan,
} from '../lib/calculator';

const PLAN_ICONS: Record<StrategyId, LucideIcon> = {
  hedge: ShieldCheck,
  balanced: Scale,
  jackpot: Rocket,
  safest: Target,
};

interface PlanPickerProps {
  plans: Record<StrategyId, StrategyPlan>;
  activeId: StrategyId | null;
  recommendedId: StrategyId | null;
  inputsValid: boolean;
  onSelect: (id: StrategyId) => void;
}

export function PlanPicker({
  plans,
  activeId,
  recommendedId,
  inputsValid,
  onSelect,
}: PlanPickerProps) {
  return (
    <div className="plan-picker">
      <div className="mini-heading">
        <h2>
          投票策略 <span>Play style</span>
        </h2>
        <span className="mini-heading-note">Pick a plan to load its votes</span>
      </div>

      <div className="plan-grid">
        {STRATEGIES.map((meta) => {
          const plan = plans[meta.id];
          const canUse = inputsValid && plan.feasible;
          const active = canUse && activeId === meta.id;
          const pick = canUse && recommendedId === meta.id;
          const Icon = PLAN_ICONS[meta.id];

          let lockText = 'Check the inputs above';
          if (inputsValid) {
            if (plan.unlockAt) lockText = `Needs ${formatTickets(plan.unlockAt)} tickets`;
            else if (plan.unavailableReason) lockText = 'Not available at these odds';
          }

          return (
            <button
              key={meta.id}
              type="button"
              data-strategy={meta.id}
              className={`plan-button ${active ? 'is-active' : ''} ${
                !canUse ? 'is-locked' : ''
              }`}
              disabled={!canUse}
              aria-pressed={canUse ? active : undefined}
              title={!canUse ? plan.unavailableReason : meta.description}
              onClick={() => onSelect(meta.id)}
            >
              <span className="plan-button-top">
                <span className="plan-button-icon" aria-hidden="true">
                  <Icon size={17} strokeWidth={2.3} />
                </span>
                <span className="plan-button-title">
                  <span className="plan-title-full">{meta.title}</span>
                  <span className="plan-title-short">{meta.shortName}</span>
                </span>
                {pick && (
                  <span
                    className="plan-pick"
                    title="Feasible plan with the highest modeled chance of finishing ahead"
                  >
                    <Star size={10} fill="currentColor" strokeWidth={2} aria-hidden="true" />
                    Top pick
                  </span>
                )}
                {active && (
                  <span className="plan-check" aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
              </span>

              {canUse ? (
                <span className="plan-button-stats">
                  <span>
                    <strong>{formatChance(plan.metrics.chanceProfitPct)}</strong> ahead
                  </span>
                  <span>
                    <strong>{formatMultiple(plan.metrics.maxReturnMultiple)}</strong> max back
                  </span>
                  <span className="plan-risk-stat">
                    <strong>{formatChance(plan.metrics.chanceFullLossPct)}</strong> full-loss risk
                  </span>
                </span>
              ) : (
                <span className="plan-lock">
                  <LockKeyhole size={12} strokeWidth={2.3} aria-hidden="true" />
                  {lockText}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
