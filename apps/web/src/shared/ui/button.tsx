import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-butter text-ink hover:bg-paper',
  secondary: 'border border-line text-paper hover:border-soft hover:bg-raised',
  quiet: 'text-soft underline-offset-4 hover:text-paper hover:underline',
};

interface Props extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
}

export function Button({ variant = 'secondary', className = '', type = 'button', ...props }: Props) {
  return (
    <button
      type={type}
      className={`rounded-md px-4 py-2.5 font-semibold transition-colors disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
