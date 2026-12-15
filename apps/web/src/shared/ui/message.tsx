import type { ReactNode } from 'react';
import { Button } from './button.tsx';

/** Error de carga de una sección, con salida para reintentar. */
export function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-4 rounded-md bg-raised p-4">
      <p>{error.message}</p>
      <Button onClick={onRetry}>Reintentar</Button>
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-coral">
      {children}
    </p>
  );
}
