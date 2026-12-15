import type { GamePage, LibraryCreate, LibraryEntry, LibraryPage, LibraryUpdate } from '@recomendador/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, query } from '../../shared/api.ts';

const LIBRARY_KEY = ['library'];
export const RECOMMENDATIONS_KEY = ['recommendations'];

export function useLibrary(params: { status?: string; sort?: string; pageSize?: number }) {
  return useQuery({
    queryKey: [...LIBRARY_KEY, params],
    queryFn: () => api<LibraryPage>('GET', `/me/library${query(params)}`),
  });
}

/** Todo cambio en el historial cambia también las recomendaciones. */
function useLibraryRefresh() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: LIBRARY_KEY }),
      client.invalidateQueries({ queryKey: RECOMMENDATIONS_KEY }),
    ]);
}

export function useAddGame() {
  const refresh = useLibraryRefresh();
  return useMutation({
    mutationFn: (entry: LibraryCreate) => api<LibraryEntry>('POST', '/me/library', entry),
    onSuccess: refresh,
  });
}

export function useUpdateEntry(slug: string) {
  const refresh = useLibraryRefresh();
  return useMutation({
    mutationFn: (changes: LibraryUpdate) => api<LibraryEntry>('PATCH', `/me/library/${slug}`, changes),
    onSuccess: refresh,
  });
}

export function useGameSearch(q: string) {
  return useQuery({
    queryKey: ['games', 'search', q],
    queryFn: () => api<GamePage>('GET', `/games${query({ q, pageSize: 8 })}`),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
  });
}
