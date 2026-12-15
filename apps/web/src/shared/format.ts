import type { PlayStatus, Recommendation } from '@recomendador/contracts';

const listFormat = new Intl.ListFormat('es', { type: 'conjunction' });
const dateFormat = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const joinList = (items: string[]) => listFormat.format(items);
export const formatDate = (isoDate: string) => dateFormat.format(new Date(isoDate));
export const yearOf = (isoDate: string | null) => isoDate?.slice(0, 4) ?? null;
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const STATUS_LABEL: Record<PlayStatus, string> = {
  PLAYING: 'Jugando',
  FINISHED: 'Terminado',
  PAUSED: 'En pausa',
  ABANDONED: 'Abandonado',
};
export const STATUSES = Object.keys(STATUS_LABEL) as PlayStatus[];

export function reasonFor({ because }: Pick<Recommendation, 'because'>): string {
  if (because.length === 0) return 'Por los gustos que elegiste';
  return `Porque jugaste ${joinList(because.map((game) => game.name))}`;
}
