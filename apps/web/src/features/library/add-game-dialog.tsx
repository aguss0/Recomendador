import type { GameSummary, PlayStatus } from '@recomendador/contracts';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { STATUSES, STATUS_LABEL, yearOf } from '../../shared/format.ts';
import { Button } from '../../shared/ui/button.tsx';
import { Cover } from '../../shared/ui/cover.tsx';
import { FormError } from '../../shared/ui/message.tsx';
import { useAddGame, useGameSearch } from './queries.ts';

export type PickedGame = Pick<GameSummary, 'slug' | 'name' | 'coverUrl' | 'releaseDate'>;

interface Props {
  /** Si ya se sabe qué juego es, se saltea la búsqueda. */
  initialGame: PickedGame | null;
  initialStatus?: PlayStatus;
  onClose: () => void;
  onAdded: (name: string) => void;
}

export function AddGameDialog({ initialGame, initialStatus = 'PLAYING', onClose, onAdded }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [game, setGame] = useState(initialGame);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  // showModal enfoca el primer botón (Cerrar), y al cambiar de paso el foco se perdería.
  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('input[type=search], input:checked')?.focus();
  }, [game]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="add-title"
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-lg bg-raised p-6 text-paper backdrop:bg-ink/85"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="add-title">{game ? game.name : 'Agregá un juego'}</h2>
        <Button variant="quiet" className="-mt-2 -mr-3" onClick={() => dialog.current?.close()}>
          Cerrar
        </Button>
      </div>
      {game ? (
        <EntryForm
          game={game}
          initialStatus={initialStatus}
          onChangeGame={() => setGame(null)}
          onAdded={() => {
            onAdded(game.name);
            dialog.current?.close();
          }}
        />
      ) : (
        <GameSearch onPick={setGame} />
      )}
    </dialog>
  );
}

function GameSearch({ onPick }: { onPick: (game: PickedGame) => void }) {
  const [text, setText] = useState('');
  const q = useDebounced(text.trim(), 250);
  const { data, error } = useGameSearch(q);
  const results = q.length >= 2 ? data?.items : undefined;

  return (
    <div className="mt-5">
      <label htmlFor="game-search" className="font-semibold">
        ¿Qué jugaste?
      </label>
      <input
        id="game-search"
        type="search"
        autoComplete="off"
        placeholder="Hollow Knight"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="field mt-1.5"
      />
      <div className="mt-3 h-88 overflow-y-auto" aria-live="polite">
        {error && <FormError>{error.message}</FormError>}
        {results?.length === 0 && (
          <p className="py-3 text-soft">No encontramos "{q}". Probá con el nombre en inglés o con menos palabras.</p>
        )}
        <ul>
          {results?.map((game) => (
            <li key={game.slug}>
              <button
                type="button"
                onClick={() => onPick(game)}
                className="flex w-full items-center gap-3 rounded-md p-2 text-left -outline-offset-2 hover:bg-ink"
              >
                <span className="w-9 shrink-0">
                  <Cover game={game} decorative />
                </span>
                <span>
                  <span className="block font-semibold">{game.name}</span>
                  <span className="text-sm text-soft">{yearOf(game.releaseDate)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

interface EntryFormProps {
  game: PickedGame;
  initialStatus: PlayStatus;
  onChangeGame: () => void;
  onAdded: () => void;
}

function EntryForm({ game, initialStatus, onChangeGame, onAdded }: EntryFormProps) {
  const add = useAddGame();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    add.mutate(
      {
        game: game.slug,
        status: data.get('status') as PlayStatus,
        rating: data.has('rating') ? Number(data.get('rating')) : null,
        lastPlayedAt: String(data.get('lastPlayedAt')) || null,
        isFavorite: data.has('isFavorite'),
      },
      { onSuccess: onAdded },
    );
  }

  return (
    <form onSubmit={submit} className="mt-5 grid gap-6 sm:grid-cols-[8rem_1fr]">
      <div className="hidden sm:block">
        <Cover game={game} decorative />
      </div>
      <div className="grid gap-5">
        <fieldset>
          <legend className="mb-2 font-semibold">¿Cómo va?</legend>
          <div className="grid grid-cols-2 gap-2">
            {STATUSES.map((status) => (
              <Choice key={status} name="status" value={status} defaultChecked={status === initialStatus}>
                {STATUS_LABEL[status]}
              </Choice>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-semibold">¿Qué nota le ponés? (opcional)</legend>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10 sm:gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((rating) => (
              <Choice key={rating} name="rating" value={String(rating)} compact>
                {rating}
              </Choice>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-1.5">
          <label htmlFor="last-played" className="font-semibold">
            Última vez que lo jugaste (opcional)
          </label>
          <input id="last-played" name="lastPlayedAt" type="date" className="field max-w-52" />
        </div>
        <label className="flex items-center gap-2.5">
          <input type="checkbox" name="isFavorite" className="size-5 accent-butter" />
          Es uno de mis favoritos
        </label>
        {add.error && <FormError>{add.error.message}</FormError>}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" type="submit" disabled={add.isPending}>
            Agregar a mi repisa
          </Button>
          <Button variant="quiet" onClick={onChangeGame}>
            Elegir otro juego
          </Button>
        </div>
      </div>
    </form>
  );
}

interface ChoiceProps {
  name: string;
  value: string;
  defaultChecked?: boolean;
  compact?: boolean;
  children: ReactNode;
}

function Choice({ name, value, defaultChecked, compact, children }: ChoiceProps) {
  return (
    <label
      className={`rounded-md border border-line py-2 text-center has-checked:border-butter has-checked:bg-butter has-checked:font-semibold has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-butter ${compact ? 'px-0' : 'px-3.5'}`}
    >
      <input type="radio" name={name} value={value} defaultChecked={defaultChecked} className="sr-only" />
      {children}
    </label>
  );
}

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
