import type { FeedbackType, GamePage, RecommendationList } from '@recomendador/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, query } from '../../shared/api.ts';
import { RECOMMENDATIONS_KEY } from '../library/queries.ts';

export function useRecommendations() {
  return useQuery({
    queryKey: RECOMMENDATIONS_KEY,
    queryFn: () => api<RecommendationList>('GET', '/me/recommendations?limit=12'),
    // Al cambiar el historial, la lista anterior queda a la vista hasta que llega la nueva.
    placeholderData: keepPreviousData,
  });
}

/** type null: deshacer. */
export function useFeedback() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, type }: { slug: string; type: FeedbackType | null }) =>
      type ? api('PUT', `/me/feedback/${slug}`, { type }) : api('DELETE', `/me/feedback/${slug}`),
    onSuccess: () => client.invalidateQueries({ queryKey: RECOMMENDATIONS_KEY }),
  });
}

export function usePopular(feature: string | undefined) {
  return useQuery({
    queryKey: ['games', 'popular', feature],
    queryFn: () => api<GamePage>('GET', `/games${query({ feature, pageSize: 12 })}`),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}
