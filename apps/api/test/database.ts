/** Base separada: los tests la vacían, así que nunca tiene que ser la de desarrollo. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://recomendador:recomendador@localhost:5433/recomendador_test';

if (!new URL(TEST_DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL tiene que apuntar a una base terminada en _test.');
}
