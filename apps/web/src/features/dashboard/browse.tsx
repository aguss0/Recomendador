import type { Feature, GameSummary } from '@recomendador/contracts';
import { useState, type ReactNode } from 'react';
import { capitalize, yearOf } from '../../shared/format.ts';
import { Cover } from '../../shared/ui/cover.tsx';
import { LoadError } from '../../shared/ui/message.tsx';
import { usePopular } from './queries.ts';

interface Props {
  tastes: Feature[];
  onAdd: (game: GameSummary) => void;
}

export function Browse({ tastes, onAdd }: Props) {
  const [chosen, setChosen] = useState<string>();
  // Si el gusto elegido dejó de estar, se vuelve a todos.
  const taste = tastes.find(({ slug }) => slug === chosen)?.slug;
  const { data, error, refetch, isPlaceholderData } = usePopular(taste);

  return (
    <section aria-labelledby="browse-title">
      <h2 id="browse-title">Los más votados</h2>
      {tastes.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
          <Filter active={!taste} onClick={() => setChosen(undefined)}>
            Todos
          </Filter>
          {tastes.map(({ slug, name }) => (
            <Filter key={slug} active={slug === taste} onClick={() => setChosen(slug)}>
              {capitalize(name)}
            </Filter>
          ))}
        </div>
      )}
      <div className="mt-6">
        {error && <LoadError error={error} onRetry={refetch} />}
        <ul
          className={`grid grid-cols-3 gap-x-4 gap-y-7 transition-opacity sm:grid-cols-4 lg:grid-cols-6 ${isPlaceholderData ? 'opacity-50' : ''}`}
        >
          {data?.items.map((game) => (
            <li key={game.slug}>
              <button type="button" onClick={() => onAdd(game)} className="group block w-full rounded-case text-left">
                <Cover game={game} decorative />
                <span className="mt-2.5 block text-sm leading-snug font-semibold group-hover:text-butter">
                  <span className="sr-only">Agregar </span>
                  {game.name}
                </span>
                <span className="text-sm text-soft">{yearOf(game.releaseDate)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Filter({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`border-b-3 py-1.5 transition-colors ${
        active ? 'border-butter font-semibold' : 'border-transparent text-soft hover:text-paper'
      }`}
    >
      {children}
    </button>
  );
}
