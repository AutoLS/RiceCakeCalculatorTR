import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CircleHelp,
  PencilLine,
  RotateCcw,
  Soup,
  TriangleAlert,
} from 'lucide-react';
import { BestPickCard, TicketBox } from './components/ControlColumn';
import { PlanPicker } from './components/PlanPicker';
import { PlayerCard } from './components/PlayerCard';
import { ResultsPanel, type CopyState } from './components/ResultsPanel';
import { RulesDialog } from './components/RulesDialog';
import {
  DEFAULT_CHANCE_PCTS,
  MAX_TOTAL_TICKETS,
  MIN_TICKETS,
  PLAYER_META,
  STRATEGIES,
  buildPlans,
  createPlayers,
  formatChance,
  getStrategyMeta,
  pickRecommended,
  validateChancePcts,
  type StrategyId,
} from './lib/calculator';
import { formatPlanForClipboard } from './lib/export';
import bannerUrl from './assets/banner.png';
import contestantsUrl from './assets/contestants.png';

const DEFAULT_TICKETS = 726;
const DEFAULT_CHANCE_INPUTS = ['10', '10', '50', '20', '10'];
const DEFAULT_STRATEGY: StrategyId = 'balanced';

function fallbackCopy(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    document.body.removeChild(area);
  }
  return ok;
}

function parseChance(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

export default function App() {
  const [ticketInput, setTicketInput] = useState(String(DEFAULT_TICKETS));
  const [chanceInputs, setChanceInputs] = useState<string[]>([...DEFAULT_CHANCE_INPUTS]);
  const [selectedStrategy, setSelectedStrategy] = useState<StrategyId>(DEFAULT_STRATEGY);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const lastValidTicketsRef = useRef(DEFAULT_TICKETS);
  const copyTimerRef = useRef<number | null>(null);

  const parsedTicket = ticketInput.trim() === '' ? null : Number(ticketInput);
  const ticketValid =
    parsedTicket !== null &&
    Number.isInteger(parsedTicket) &&
    parsedTicket >= MIN_TICKETS &&
    parsedTicket <= MAX_TOTAL_TICKETS;
  const ticketCount = ticketValid ? (parsedTicket as number) : 0;

  const parsedChances = chanceInputs.map(parseChance);
  const fieldChancesValid = parsedChances.map(
    (chance) => Number.isFinite(chance) && chance > 0,
  );
  const validation = validateChancePcts(parsedChances);
  const allValid = ticketValid && validation.valid;
  const chanceKey = chanceInputs.join('|');

  const ticketError = ticketValid
    ? undefined
    : ticketInput.trim() === ''
      ? 'Enter how many tickets you have (10–5,000).'
      : parsedTicket !== null && parsedTicket < MIN_TICKETS
        ? `At least ${MIN_TICKETS} tickets are needed for a valid bet.`
        : 'Use 10–5,000 tickets for one round.';
  const errorMessage = !validation.valid ? validation.message : ticketError;

  const players = useMemo(
    () => (validation.valid ? createPlayers(parsedChances) : null),
    [validation.valid, chanceKey],
  );

  const plans = useMemo(
    () =>
      buildPlans(
        ticketValid ? ticketCount : 0,
        validation.valid ? parsedChances : DEFAULT_CHANCE_PCTS,
      ),
    [ticketValid, ticketCount, validation.valid, chanceKey],
  );

  const recommendedId = allValid ? pickRecommended(plans) : null;

  const activePlan = useMemo(() => {
    if (!allValid) return null;
    if (plans[selectedStrategy].feasible) return plans[selectedStrategy];
    return (
      STRATEGIES.map((strategy) => plans[strategy.id]).find((plan) => plan.feasible) ?? null
    );
  }, [allValid, plans, selectedStrategy]);
  const activeStrategyId = activePlan?.id ?? null;
  const recommendedPlan = recommendedId ? plans[recommendedId] : null;
  const recommendedMeta = recommendedId ? getStrategyMeta(recommendedId) : null;

  useEffect(() => {
    if (ticketValid) lastValidTicketsRef.current = ticketCount;
  }, [ticketValid, ticketCount]);

  useEffect(() => {
    if (!allValid) return;
    if (!plans[selectedStrategy].feasible) {
      const fallback = STRATEGIES.find((strategy) => plans[strategy.id].feasible);
      if (fallback) setSelectedStrategy(fallback.id);
    }
  }, [allValid, plans, selectedStrategy]);

  useEffect(() => {
    setCopyState('idle');
  }, [activeStrategyId, ticketCount, chanceKey]);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      document.body.classList.remove('modal-open');
    },
    [],
  );

  const handleTicketChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits === '') {
      setTicketInput('');
      return;
    }
    const numeric = Number(digits);
    if (!Number.isFinite(numeric)) return;
    setTicketInput(String(Math.min(numeric, MAX_TOTAL_TICKETS)));
  };

  const handleTicketStep = (delta: number) => {
    const base =
      parsedTicket !== null && Number.isFinite(parsedTicket)
        ? parsedTicket
        : lastValidTicketsRef.current;
    const next = Math.max(MIN_TICKETS, Math.min(MAX_TOTAL_TICKETS, base + delta));
    setTicketInput(String(next));
  };

  const handleChanceChange = (index: number, raw: string) => {
    let cleaned = raw.replace(',', '.').replace(/[^\d.]/g, '');
    const dot = cleaned.indexOf('.');
    if (dot !== -1) {
      cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '');
    }
    if (cleaned.startsWith('.')) cleaned = `0${cleaned}`;
    cleaned = cleaned.slice(0, 6);
    setChanceInputs((previous) =>
      previous.map((value, currentIndex) => (currentIndex === index ? cleaned : value)),
    );
  };

  const handleChanceBlur = (index: number) => {
    const raw = chanceInputs[index];
    const numeric = parseChance(raw);
    if (raw.trim() !== '' && Number.isFinite(numeric)) {
      const canonical = String(Math.round(numeric * 100) / 100);
      if (canonical !== raw) {
        setChanceInputs((previous) =>
          previous.map((value, currentIndex) => (currentIndex === index ? canonical : value)),
        );
      }
    }
  };

  const resetAll = () => {
    setTicketInput(String(DEFAULT_TICKETS));
    setChanceInputs([...DEFAULT_CHANCE_INPUTS]);
    setSelectedStrategy(DEFAULT_STRATEGY);
    setCopyState('idle');
  };

  const handleCopy = async () => {
    if (!activePlan || !players) return;
    const text = formatPlanForClipboard(activePlan, players, ticketCount);
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        ok = fallbackCopy(text);
      } catch {
        ok = false;
      }
    }
    setCopyState(ok ? 'copied' : 'error');
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopyState('idle'), 2400);
  };

  const allFieldsNumeric = parsedChances.every((chance) => Number.isFinite(chance));
  let sumStatusText = 'Total —';
  if (allFieldsNumeric && Number.isFinite(validation.total)) {
    sumStatusText = `Total ${formatChance(validation.total, 2)}`;
  }
  let sumNeedsText = '';
  if (
    allFieldsNumeric &&
    !validation.valid &&
    validation.needs &&
    Math.abs(validation.needs) > 0.009
  ) {
    sumNeedsText =
      validation.needs > 0
        ? `add ${formatChance(validation.needs, 2)}`
        : `remove ${formatChance(Math.abs(validation.needs), 2)}`;
  }

  return (
    <div className="page-backdrop">
      <a className="skip-link" href="#calculator">
        Skip to the calculator
      </a>

      <div className="game-window">
        <header className="window-bar">
          <div className="window-title">
            <span className="bar-bowl" aria-hidden="true">
              <Soup size={19} strokeWidth={2.5} />
            </span>
            <h1>
              投票計算器 <span>Vote helper</span>
            </h1>
            <span className="static-pill">STATIC · OFFLINE</span>
          </div>

          <div className="window-actions">
            <button
              type="button"
              className="blue-button how-button"
              aria-label="玩法說明 How it works"
              onClick={() => setRulesOpen(true)}
            >
              <CircleHelp size={16} strokeWidth={2.5} aria-hidden="true" />
              <span>
                玩法說明 <small>How it works</small>
              </span>
            </button>
            <button
              type="button"
              className="reset-button"
              onClick={resetAll}
              aria-label="Reset to the game defaults"
              title="Reset to 726 tickets and 10 / 10 / 50 / 20 / 10 odds"
            >
              <RotateCcw size={17} strokeWidth={2.8} aria-hidden="true" />
            </button>
          </div>
        </header>

        <main id="calculator" className="game-board">
          <div className="game-grid">
            <div className="control-column">
              <TicketBox
                value={ticketInput}
                numeric={parsedTicket !== null && Number.isFinite(parsedTicket) ? parsedTicket : null}
                valid={ticketValid}
                error={ticketError}
                onChange={handleTicketChange}
                onStep={handleTicketStep}
                onPreset={(value) => setTicketInput(String(value))}
              />
              <BestPickCard
                inputsValid={allValid}
                errorMessage={errorMessage}
                meta={recommendedMeta}
                plan={recommendedPlan}
                showing={allValid && recommendedId !== null && activeStrategyId === recommendedId}
                onShow={() => {
                  if (recommendedId) setSelectedStrategy(recommendedId);
                }}
              />
            </div>

            <section className="stage-column" aria-label="Player board and play styles">
              <div className="art-stack">
                <div className="art-banner">
                  <img
                    src={bannerUrl}
                    alt="年糕湯大胃王大會 — Rice Cake Cup eating contest"
                    width="770"
                    height="87"
                  />
                  <span className="tool-badge">投票計算器 · CALCULATOR</span>
                </div>
                <img
                  className="scene-art"
                  src={contestantsUrl}
                  alt="The five chibi contestants eating rice cake soup at a long wooden table"
                  width="866"
                  height="272"
                />
              </div>

              <div className="odds-bar">
                <span className="odds-hint">
                  <PencilLine size={13} strokeWidth={2.4} aria-hidden="true" />
                  Edit win chances — the five values must total 100%.
                </span>
                <span
                  className={`sum-pill ${validation.valid ? 'is-ok' : 'is-bad'}`}
                  role="status"
                  aria-live="polite"
                >
                  {validation.valid ? (
                    <CheckCircle2 size={14} strokeWidth={2.7} aria-hidden="true" />
                  ) : (
                    <TriangleAlert size={14} strokeWidth={2.7} aria-hidden="true" />
                  )}
                  {sumStatusText}
                  {sumNeedsText ? ` · ${sumNeedsText}` : ''}
                </span>
              </div>

              <div className="players-grid">
                {PLAYER_META.map((meta, index) => (
                  <PlayerCard
                    key={meta.id}
                    id={meta.id}
                    boardName={meta.boardName}
                    chanceInput={chanceInputs[index]}
                    chanceInvalid={!fieldChancesValid[index]}
                    votes={allValid ? (activePlan?.allocation[index] ?? 0) : null}
                    onChanceChange={(raw) => handleChanceChange(index, raw)}
                    onChanceBlur={() => handleChanceBlur(index)}
                  />
                ))}
              </div>

              <PlanPicker
                plans={plans}
                activeId={activeStrategyId}
                recommendedId={recommendedId}
                inputsValid={allValid}
                onSelect={setSelectedStrategy}
              />
            </section>

            <div className="results-column">
              <ResultsPanel
                plan={allValid ? activePlan : null}
                players={allValid ? players : null}
                tickets={ticketCount}
                recommended={
                  allValid && activePlan !== null && activePlan.id === recommendedId
                }
                errorMessage={errorMessage}
                copyState={copyState}
                onCopy={handleCopy}
              />
            </div>
          </div>
        </main>

        <footer className="window-foot">
          <span>
            <strong>Static calculator</strong>
          </span>
          <span>
            payout = floor(votes × 100 ÷ win chance) · 10 min / 1,000 max per backed player
          </span>
        </footer>
      </div>

      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
