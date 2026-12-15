import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './app.tsx';
import { SESSION_KEY } from './features/auth/session.ts';
import { ApiError } from './shared/api.ts';
import './styles.css';

const client = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      // La sesión venció mientras la página estaba abierta.
      if (error instanceof ApiError && error.status === 401) client.setQueryData(SESSION_KEY, null);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Reintentar un 4xx da siempre lo mismo.
      retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
