import type { GamePage } from '@recomendador/contracts';
import { useQuery } from '@tanstack/react-query';
import type { ComponentProps, FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, api, query } from '../../shared/api.ts';
import { Button } from '../../shared/ui/button.tsx';
import { Cover } from '../../shared/ui/cover.tsx';
import { FormError } from '../../shared/ui/message.tsx';
import { useEnter } from './session.ts';

const COPY = {
  login: {
    title: 'Volvé a tu repisa',
    submit: 'Entrar',
    question: '¿Todavía no tenés cuenta?',
    link: 'Creá una',
    to: '/crear-cuenta',
  },
  register: {
    title: 'Armá tu repisa de juegos',
    submit: 'Crear cuenta',
    question: '¿Ya tenés cuenta?',
    link: 'Entrá',
    to: '/entrar',
  },
};

export function AuthPage({ mode }: { mode: keyof typeof COPY }) {
  const copy = COPY[mode];
  const enter = useEnter(mode);
  const fields = enter.error instanceof ApiError ? enter.error.fields : {};
  const hasFieldErrors = Object.keys(fields).length > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '');
    const credentials = { email: text('email'), password: text('password') };
    enter.mutate(mode === 'register' ? { ...credentials, username: text('username') } : credentials);
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(24rem,2fr)_3fr]">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">
          <h1 className="text-4xl leading-tight font-extrabold">{copy.title}</h1>
          <p className="mt-4 text-lg text-soft">
            Anotá lo que jugás y te decimos qué jugar después, y por qué.
          </p>
          <form onSubmit={submit} className="mt-8 grid gap-5">
            <Field label="Email" name="email" type="email" autoComplete="email" error={fields.email} />
            {mode === 'register' && (
              <Field
                label="Nombre de usuario"
                name="username"
                autoComplete="username"
                hint="De 3 a 20 letras, números o guiones bajos"
                error={fields.username}
              />
            )}
            <Field
              label="Contraseña"
              name="password"
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              hint={mode === 'register' ? 'Al menos 8 caracteres' : undefined}
              error={fields.password}
            />
            {enter.error && !hasFieldErrors && <FormError>{enter.error.message}</FormError>}
            <Button variant="primary" type="submit" disabled={enter.isPending}>
              {copy.submit}
            </Button>
          </form>
          <p className="mt-6 text-soft">
            {copy.question}{' '}
            <Link to={copy.to} className="font-semibold text-butter underline underline-offset-4">
              {copy.link}
            </Link>
          </p>
        </div>
      </div>
      <PopularShelves />
    </main>
  );
}

interface FieldProps extends ComponentProps<'input'> {
  label: string;
  name: string;
  hint?: string;
  error?: string;
}

function Field({ label, name, hint, error, ...props }: FieldProps) {
  const note = error ?? hint;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        required
        className="field"
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${name}-note` : undefined}
        {...props}
      />
      {note && (
        <p id={`${name}-note`} className={`text-sm ${error ? 'text-coral' : 'text-soft'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

const PER_SHELF = 5;
const SHELVES = 3;

function PopularShelves() {
  const { data } = useQuery({
    queryKey: ['games', 'wall'],
    queryFn: () => api<GamePage>('GET', `/games${query({ pageSize: PER_SHELF * SHELVES })}`),
    staleTime: Infinity,
  });
  const games = data?.items ?? [];
  return (
    <div aria-hidden className="hidden flex-col justify-center gap-10 overflow-hidden bg-raised py-10 pl-10 lg:flex">
      {Array.from({ length: SHELVES }, (_, shelf) => (
        <div key={shelf} className="flex items-end gap-4 border-b-8 border-line pr-4" style={{ marginLeft: shelf * 28 }}>
          {games.slice(shelf * PER_SHELF, (shelf + 1) * PER_SHELF).map((game) => (
            <div key={game.slug} className="w-[clamp(6rem,11vw,10.5rem)] shrink-0">
              <Cover game={game} decorative eager />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
