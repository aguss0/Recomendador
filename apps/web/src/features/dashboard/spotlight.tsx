import type { FeedbackType, Recommendation } from '@recomendador/contracts';
import { joinList, reasonFor, yearOf } from '../../shared/format.ts';
import { Button } from '../../shared/ui/button.tsx';
import { Cover } from '../../shared/ui/cover.tsx';

interface Props {
  items: Recommendation[];
  selected: Recommendation;
  onSelect: (slug: string) => void;
  onAdd: (item: Recommendation) => void;
  onFeedback: (item: Recommendation, type: FeedbackType) => void;
}

export function Spotlight({ items, selected, onSelect, onAdd, onFeedback }: Props) {
  const { game, sharedFeatures } = selected;
  const year = yearOf(game.releaseDate);

  return (
    <section aria-label="Recomendados para vos">
      <div className="grid items-center gap-x-14 gap-y-8 md:grid-cols-[minmax(0,26rem)_1fr]">
        <CoverStack key={game.slug} item={selected} />
        <div aria-live="polite">
          <p className="text-lg text-soft">{reasonFor(selected)}</p>
          <h1
            className={`mt-3 leading-[1.05] font-extrabold ${
              game.name.length > 26 ? 'text-3xl lg:text-5xl' : 'text-4xl sm:text-5xl lg:text-6xl'
            }`}
          >
            {game.name}
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg">
            {year && `Salió en ${year}. `}
            Tienen en común: {joinList(sharedFeatures.map((feature) => feature.name))}.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => onAdd(selected)}>
              Agregar a mi repisa
            </Button>
            <Button onClick={() => onFeedback(selected, 'ALREADY_PLAYED')}>
              Ya lo jugué
            </Button>
            <Button onClick={() => onFeedback(selected, 'NOT_INTERESTED')}>
              No me interesa
            </Button>
          </div>
        </div>
      </div>
      <Shelf items={items} selectedSlug={game.slug} onSelect={onSelect} />
    </section>
  );
}

/** El juego recomendado adelante y, asomando por detrás, los del usuario que lo explican. */
function CoverStack({ item }: { item: Recommendation }) {
  const [first, second] = item.because;
  const single = !first;
  return (
    <div aria-hidden className={`relative mx-auto w-full max-w-84 md:max-w-none ${single ? 'px-[17%]' : 'pl-[37%]'}`}>
      {second && (
        <div className="absolute -top-[1%] left-[7%] w-[46%] origin-bottom-right -rotate-9 animate-pull">
          <Cover game={second} decorative eager />
        </div>
      )}
      {first && (
        <div className="absolute -bottom-[2%] left-0 w-[45%] origin-bottom-right -rotate-4 animate-pull">
          <Cover game={first} decorative eager />
        </div>
      )}
      <div className="relative">
        <Cover game={item.game} decorative eager />
      </div>
    </div>
  );
}

interface ShelfProps {
  items: Recommendation[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

function Shelf({ items, selectedSlug, onSelect }: ShelfProps) {
  return (
    <div className="mt-10 overflow-x-auto pt-7">
      <ul className="flex w-max min-w-full items-end gap-3 border-b-8 border-line px-2">
        {items.map(({ game }) => {
          const selected = game.slug === selectedSlug;
          return (
            <li key={game.slug} className="w-21 shrink-0 sm:w-23">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(game.slug)}
                className={`block w-full rounded-case transition-transform duration-200 ${
                  selected ? '-translate-y-4 ring-3 ring-butter' : 'hover:-translate-y-1.5'
                }`}
              >
                <Cover game={game} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
