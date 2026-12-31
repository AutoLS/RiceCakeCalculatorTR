import { useEffect, useRef } from 'react';
import {
  Info,
  Rocket,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Ticket,
  TriangleAlert,
  X,
} from 'lucide-react';

interface RulesDialogProps {
  open: boolean;
  onClose: () => void;
}

export function RulesDialog({ open, onClose }: RulesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      document.body.classList.add('modal-open');
    } else if (dialog.open) {
      dialog.close();
    }

    return () => {
      document.body.classList.remove('modal-open');
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="rules-dialog"
      aria-labelledby="rules-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="rules-window">
        <header className="rules-head">
          <div>
            <span className="rules-kicker">玩法說明 · How it works</span>
            <h2 id="rules-title">How this calculator thinks</h2>
          </div>
          <button type="button" className="rules-close" onClick={onClose} aria-label="Close rules">
            <X size={21} strokeWidth={3} aria-hidden="true" />
          </button>
        </header>

        <div className="rules-body" tabIndex={0} aria-label="Calculator rules">
          <p className="rules-lead">
            A static helper for the Rice Cake Cup vote. Type in your tickets and the five win
            chances on the board; it does the math and never sends a vote.
          </p>

          <section className="rules-section" aria-labelledby="rules-inputs">
            <h3 id="rules-inputs">
              <span>1</span>
              Your inputs
            </h3>
            <div className="rules-input-grid">
              <div className="rules-tip-card">
                <Ticket size={18} strokeWidth={2.3} aria-hidden="true" />
                <div>
                  <strong>Tickets</strong>
                  <p>
                    Enter 10–5,000 for one round. Each backed player must get at least 10 and can
                    take at most 1,000.
                  </p>
                </div>
              </div>
              <div className="rules-tip-card">
                <Scale size={18} strokeWidth={2.3} aria-hidden="true" />
                <div>
                  <strong>Win chances</strong>
                  <p>
                    Every player needs a chance above 0%, and the five values must add up to 100%.
                    The payout multiple is 100 ÷ win chance.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="rules-section" aria-labelledby="rules-payout">
            <h3 id="rules-payout">
              <span>2</span>
              The payout rule
            </h3>
            <div className="rules-formula">
              <span className="rules-formula-label">If that player wins</span>
              <strong>floor( votes × 100 ÷ win chance )</strong>
              <small>
                For example: 72 votes on a 10% player pays 72 × 10 = 720 tickets. Fractional
                rewards round down. On fair odds, a fully staked plan expects to return about what
                you stake.
              </small>
            </div>
          </section>

          <section className="rules-section" aria-labelledby="rules-plays">
            <h3 id="rules-plays">
              <span>3</span>
              The four plays
            </h3>
            <div className="rules-plays">
              <article className="rules-play tone-hedge">
                <h4>
                  <ShieldCheck size={18} strokeWidth={2.4} aria-hidden="true" />
                  Zero-Risk Hedge
                </h4>
                <p>
                  Splits votes in proportion to win chance so every winner pays roughly the same.
                  Rounding votes top up the favorite. It unlocks when every player can receive 10
                  (100 tickets on the default board). The even hedge tops out at 1,000 ÷ the
                  largest win chance (2,000 by default); extra tickets stay in your wallet. If the
                  caps cannot hold an equal split, this plan locks.
                </p>
              </article>
              <article className="rules-play tone-balanced">
                <h4>
                  <Scale size={18} strokeWidth={2.4} aria-hidden="true" />
                  Balanced Hedge
                </h4>
                <p>
                  Starts with a 60 : 25 : 15 split across the three likeliest winners. Ties go to
                  the lowest player number. It needs 30 tickets and tops out at 3,000 across three
                  players; extra tickets stay in your wallet.
                </p>
              </article>
              <article className="rules-play tone-jackpot">
                <h4>
                  <Rocket size={18} strokeWidth={2.4} aria-hidden="true" />
                  Maximum Jackpot
                </h4>
                <p>
                  Fills the biggest payout multipliers first — the least likely winners — up to
                  1,000 on each. Equal multipliers go to lower player numbers first. If fewer than
                  10 tickets remain for the next player, that sliver stays unspent.
                </p>
              </article>
              <article className="rules-play tone-safest">
                <h4>
                  <Target size={18} strokeWidth={2.4} aria-hidden="true" />
                  Safest Single-Bet
                </h4>
                <p>
                  Puts everything on the single highest win chance, up to 1,000 tickets. Any extra
                  tickets stay in your wallet. It is the best hit rate a one-player bet can get.
                </p>
              </article>
            </div>
          </section>

          <section className="rules-section" aria-labelledby="rules-pick">
            <h3 id="rules-pick">
              <span>4</span>
              What “Top pick” means
            </h3>
            <div className="rules-best">
              <Sparkles size={20} strokeWidth={2.3} aria-hidden="true" />
              <div>
                <strong>Best bet for your numbers</strong>
                <p>
                  The feasible plan with the highest modeled chance of finishing ahead. Ties prefer
                  more outcomes that pay something, then fewer full-loss outcomes. It is a
                  transparent preference, not a prediction — change the odds and the pick can
                  change.
                </p>
              </div>
              <Star size={15} fill="currentColor" strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="rules-warning">
              <TriangleAlert size={19} strokeWidth={2.3} aria-hidden="true" />
              <p>
                <strong>“Zero-risk” covers outcomes, not profit.</strong> Every winner pays
                something, but the hedge can still come back short: on the default board with 726
                tickets it returns 720–732. Maximum Jackpot and Safest Single-Bet can return
                nothing.
              </p>
            </div>
          </section>

          <p className="rules-source">
            <Info size={13} strokeWidth={2.2} aria-hidden="true" />
            An independent, offline calculator. It does not place votes, connect to the game, or
            promise a profit. Actual odds, caps and settlement follow the live Rice Cake Cup
            event rules.
          </p>
        </div>

        <footer className="rules-foot">
          <span>Static · runs entirely in your browser</span>
          <button type="button" className="blue-button" onClick={onClose}>
            Back to the calculator
          </button>
        </footer>
      </div>
    </dialog>
  );
}
