import { formatMultiple, formatTickets } from '../lib/calculator';

interface PlayerCardProps {
  id: number;
  boardName: string;
  chanceInput: string;
  chanceInvalid: boolean;
  votes: number | null;
  onChanceChange: (raw: string) => void;
  onChanceBlur: () => void;
}

function clampChance(value: number): string {
  const clamped = Math.max(0, Math.min(99.99, Math.round(value * 100) / 100));
  return String(clamped);
}

export function PlayerCard({
  id,
  boardName,
  chanceInput,
  chanceInvalid,
  votes,
  onChanceChange,
  onChanceBlur,
}: PlayerCardProps) {
  const numericChance = chanceInput.trim() === '' ? Number.NaN : Number(chanceInput);
  const multiplier =
    Number.isFinite(numericChance) && numericChance > 0 ? 100 / numericChance : null;
  const step = (amount: number) => {
    const current = Number.isFinite(numericChance) ? numericChance : 0;
    onChanceChange(clampChance(current + amount));
  };

  return (
    <article className="player-card" data-player={id}>
      <header className="player-head">
        <h3>{boardName}</h3>
        <span>
          Player {id} · {multiplier ? `${formatMultiple(multiplier)} payout` : '— payout'}
        </span>
      </header>

      <div className="player-body">
        <label
          className={`player-field chance-field ${chanceInvalid ? 'is-invalid' : ''}`}
        >
          <span className="field-label">
            勝率
            <small>Win chance</small>
          </span>
          <span className="field-control">
            <input
              className="chance-input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-label={`${boardName} win chance in percent`}
              aria-invalid={chanceInvalid}
              value={chanceInput}
              onChange={(event) => onChanceChange(event.target.value)}
              onBlur={onChanceBlur}
              onKeyDown={(event) => {
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  step(event.shiftKey ? 0.1 : 1);
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  step(event.shiftKey ? -0.1 : -1);
                } else if (event.key === 'Enter') {
                  event.currentTarget.blur();
                }
              }}
            />
            <span className="field-unit" aria-hidden="true">
              %
            </span>
          </span>
        </label>

        <div className="player-field votes-field">
          <span className="field-label">
            你的票數
            <small>Your votes</small>
          </span>
          <strong className="votes-value" aria-label={`${boardName} votes under the selected plan`}>
            {votes === null ? '—' : formatTickets(votes)}
          </strong>
        </div>
      </div>
    </article>
  );
}
