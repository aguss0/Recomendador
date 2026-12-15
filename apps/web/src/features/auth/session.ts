import type { Account, LoginInput, RegisterInput } from '@recomendador/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../../shared/api.ts';

export const SESSION_KEY = ['session'];

/** null: no hay sesión. undefined: todavía no se sabe. */
export function useSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: async (): Promise<Account | null> => {
      try {
        return await api<Account>('GET', '/me');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
  });
}

export function useEnter(mode: 'login' | 'register') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput | RegisterInput) => api<Account>('POST', `/auth/${mode}`, input),
    onSuccess: (account) => client.setQueryData(SESSION_KEY, account),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api('POST', '/auth/logout'),
    onSuccess: () => {
      // Nada de esta cuenta tiene que quedar en memoria para la próxima.
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0] });
      client.setQueryData(SESSION_KEY, null);
    },
  });
}
