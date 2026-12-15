import type { Account, FeedbackType, PlayStatus, Recommendation } from '@recomendador/contracts';
import { useState, type ReactNode } from 'react';
import { Button } from '../../shared/ui/button.tsx';
import { LoadError } from '../../shared/ui/message.tsx';
import { useLogout } from '../auth/session.ts';
import { AddGameDialog, type PickedGame } from '../library/add-game-dialog.tsx';
import { EntryList } from '../library/entry-list.tsx';
import { useLibrary } from '../library/queries.ts';
import { Browse } from './browse.tsx';
import { useFeedback, useRecommendations } from './queries.ts';
import { Spotlight } from './spotlight.tsx';

interface Notice {
  text: string;
  undoSlug?: string;
}

export function DashboardPage({ account }: { account: Account }) {
  const recommendations = useRecommendations();
  const feedback = useFeedback();
  const logout = useLogout();
  const [selectedSlug, setSelectedSlug] = useState<string>();
  const [adding, setAdding] = useState<{ game: PickedGame | null; status?: PlayStatus }>();
  const [notice, setNotice] = useState<Notice>();

  const items = recommendations.data?.items ?? [];
  const selected = items.find(({ game }) => game.slug === selectedSlug) ?? items[0];

  function sendFeedback({ game }: Recommendation, type: FeedbackType) {
    // Sin deshabilitar los botones: quien usa teclado perdería el foco.
    if (feedback.isPending) return;
    const text = type === 'NOT_INTERESTED' ? `No te vamos a recomendar ${game.name}.` : `Anotado: ya jugaste ${game.name}.`;
    feedback.mutate(
      { slug: game.slug, type },
      {
        onSuccess: () => setNotice({ text, undoSlug: game.slug }),
        onError: (error) => setNotice({ text: error.message }),
      },
    );
  }

  function undo(slug: string) {
    feedback.mutate(
      { slug, type: null },
      {
        onSuccess: () => {
          setSelectedSlug(slug);
          setNotice(undefined);
        },
        onError: (error) => setNotice({ text: error.message }),
      },
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3 py-5">
        <p className="font-display text-xl font-black sm:text-2xl" style={{ fontStretch: '150%' }}>
          Repisa
        </p>
        <div className="flex items-center sm:gap-2">
          <Button onClick={() => setAdding({ game: null })}>Agregar juego</Button>
          <Button variant="quiet" className="-mr-3" disabled={logout.isPending} onClick={() => logout.mutate()}>
            Salir
          </Button>
        </div>
      </header>

      <main className="grid grid-cols-[minmax(0,1fr)] gap-16 pt-6 pb-16 sm:pt-10">
        {recommendations.error ? (
          <LoadError error={recommendations.error} onRetry={recommendations.refetch} />
        ) : recommendations.isPending ? (
          <div className="h-120" role="status">
            <span className="sr-only">Buscando recomendaciones</span>
          </div>
        ) : selected ? (
          <Spotlight
            items={items}
            selected={selected}
            onSelect={setSelectedSlug}
            onAdd={({ game }) => setAdding({ game })}
            onFeedback={sendFeedback}
          />
        ) : (
          <EmptyShelf username={account.username} onAdd={() => setAdding({ game: null, status: 'FINISHED' })} />
        )}
        <History />
        <Browse tastes={recommendations.data?.tastes ?? []} onAdd={(game) => setAdding({ game })} />
      </main>

      <footer className="border-t border-raised py-6 text-sm text-soft">
        Datos e imágenes de los juegos:{' '}
        <a href="https://www.igdb.com" className="underline underline-offset-4 hover:text-paper">
          IGDB
        </a>
      </footer>

      <div role="status" className="fixed inset-x-4 bottom-4 z-10 mx-auto w-fit">
        {notice && (
          <div className="flex items-center gap-2 rounded-md bg-paper py-1.5 pr-1.5 pl-4 text-ink shadow-case">
            <p>{notice.text}</p>
            {notice.undoSlug && (
              <button type="button" onClick={() => undo(notice.undoSlug!)} className="rounded px-2.5 py-1.5 font-bold underline">
                Deshacer
              </button>
            )}
            <button type="button" onClick={() => setNotice(undefined)} className="rounded px-2.5 py-1.5">
              Cerrar
            </button>
          </div>
        )}
      </div>

      {adding && (
        <AddGameDialog
          initialGame={adding.game}
          initialStatus={adding.status}
          onClose={() => setAdding(undefined)}
          onAdded={(name) => setNotice({ text: `${name} ya está en tu repisa.` })}
        />
      )}
    </div>
  );
}

function EmptyShelf({ username, onAdd }: { username: string; onAdd: () => void }) {
  return (
    <section className="border-b-8 border-line pb-12">
      <h1 className="max-w-[16ch] text-4xl leading-[1.05] font-extrabold sm:text-6xl">
        Tu repisa está vacía, {username}
      </h1>
      <p className="mt-5 max-w-[52ch] text-lg text-soft">
        Agregá tres juegos que te hayan gustado. Con eso alcanza para empezar a recomendarte otros.
      </p>
      <Button variant="primary" className="mt-7" onClick={onAdd}>
        Agregar el primero
      </Button>
    </section>
  );
}

const RECENT_SHOWN = 4;

function History() {
  const playing = useLibrary({ status: 'PLAYING', pageSize: 4 });
  // De más, porque los que está jugando se muestran aparte.
  const recent = useLibrary({ sort: 'recent', pageSize: 12 });
  const error = playing.error ?? recent.error;
  if (error) {
    return (
      <LoadError
        error={error}
        onRetry={() => {
          void playing.refetch();
          void recent.refetch();
        }}
      />
    );
  }
  if (!playing.data || !recent.data || recent.data.total === 0) return null;

  const finished = recent.data.items.filter(({ status }) => status !== 'PLAYING').slice(0, RECENT_SHOWN);
  return (
    <div className="grid gap-x-14 gap-y-12 md:grid-cols-2">
      <Column title="Estás jugando">
        {playing.data.items.length > 0 ? (
          <EntryList entries={playing.data.items} />
        ) : (
          <p className="text-soft">Nada por ahora. Cuando empieces uno, agregalo como "Jugando".</p>
        )}
      </Column>
      <Column title="Lo último que jugaste">
        {finished.length > 0 ? (
          <EntryList entries={finished} />
        ) : (
          <p className="text-soft">Acá van a aparecer los juegos que termines, pauses o abandones.</p>
        )}
      </Column>
    </div>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-5">{title}</h2>
      {children}
    </section>
  );
}
