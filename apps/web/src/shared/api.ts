interface ErrorBody {
  error?: { code: string; message: string; details?: { path: string; message: string }[] };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** Mensajes por campo, cuando el problema es de validación. */
  readonly fields: Record<string, string>;

  constructor(status: number, body: ErrorBody) {
    super(body.error?.message ?? 'No pudimos conectar con el servidor. Probá de nuevo en un momento.');
    this.status = status;
    this.code = body.error?.code ?? 'UNKNOWN';
    this.fields = Object.fromEntries((body.error?.details ?? []).map(({ path, message }) => [path, message]));
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export async function api<T = void>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw new ApiError(0, {});
  }
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => ({})));
  return response.status === 204 ? (undefined as T) : response.json();
}

export function query(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== '');
  return `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)]))}`;
}
