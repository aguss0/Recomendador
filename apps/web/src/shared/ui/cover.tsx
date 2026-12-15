interface Props {
  game: { name: string; coverUrl: string | null };
  className?: string;
  /** Cuando el nombre ya está escrito al lado, la portada no lo repite en voz alta. */
  decorative?: boolean;
  eager?: boolean;
}

export function Cover({ game, className = '', decorative = false, eager = false }: Props) {
  const frame = `block aspect-[264/374] w-full rounded-case bg-raised object-cover shadow-case ${className}`;
  if (!game.coverUrl) {
    return (
      <span className={`${frame} grid place-items-center p-2 text-center text-sm text-soft`} aria-hidden={decorative}>
        {game.name}
      </span>
    );
  }
  return (
    <img
      src={game.coverUrl}
      alt={decorative ? '' : game.name}
      width={264}
      height={374}
      loading={eager ? 'eager' : 'lazy'}
      className={frame}
    />
  );
}
