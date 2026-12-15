import type { LibraryEntry, PlayStatus } from '@recomendador/contracts';
import { STATUSES, STATUS_LABEL, formatDate } from '../../shared/format.ts';
import { Cover } from '../../shared/ui/cover.tsx';
import { FormError } from '../../shared/ui/message.tsx';
import { useUpdateEntry } from './queries.ts';

export function EntryList({ entries }: { entries: LibraryEntry[] }) {
  return (
    <ul className="grid gap-4">
      {entries.map((entry) => (
        <EntryRow key={entry.game.slug} entry={entry} />
      ))}
    </ul>
  );
}

function EntryRow({ entry }: { entry: LibraryEntry }) {
  const update = useUpdateEntry(entry.game.slug);
  const facts = [
    entry.rating !== null && `Le pusiste ${entry.rating}`,
    entry.lastPlayedAt && `Última vez: ${formatDate(entry.lastPlayedAt)}`,
  ].filter(Boolean);

  return (
    <li className="flex gap-4">
      <div className="w-16 shrink-0">
        <Cover game={entry.game} decorative />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{entry.game.name}</p>
        <p className="text-sm text-soft">{facts.join('. ') || 'Sin nota todavía'}</p>
        <select
          aria-label={`Estado de ${entry.game.name}`}
          value={update.isPending ? update.variables.status : entry.status}
          onChange={(event) => update.mutate({ status: event.target.value as PlayStatus })}
          className="mt-2 rounded-md border border-line bg-ink px-2 py-1.5 text-sm"
        >
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABEL[status]}
            </option>
          ))}
        </select>
        {update.error && <FormError>{update.error.message}</FormError>}
      </div>
    </li>
  );
}
