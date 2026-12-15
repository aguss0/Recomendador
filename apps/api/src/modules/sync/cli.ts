import { parseArgs } from 'node:util';
import { config } from '../../shared/config.ts';
import { db } from '../../shared/db.ts';
import { IgdbProvider } from './igdb.provider.ts';
import { SyncRepository } from './sync.repository.ts';
import { SyncService } from './sync.service.ts';

const { values } = parseArgs({
  options: {
    limit: { type: 'string', default: '3000' },
    search: { type: 'string' },
    remap: { type: 'boolean', default: false },
  },
});

async function main() {
  await db.$queryRaw`SELECT 1`.catch((cause: unknown) => {
    throw new Error('No se pudo conectar a la base. ¿Está abierto Docker? Probá con: npm run db:up', { cause });
  });
  const repository = new SyncRepository(db);
  if (values.remap) {
    await repository.syncTaxonomy();
    console.log(`Features recalculadas en ${await repository.remapFeatures()} juegos.`);
    return;
  }

  const { IGDB_CLIENT_ID: clientId, IGDB_CLIENT_SECRET: clientSecret } = config;
  if (!clientId || !clientSecret) {
    throw new Error('Faltan IGDB_CLIENT_ID e IGDB_CLIENT_SECRET en apps/api/.env.');
  }
  const service = new SyncService(new IgdbProvider({ clientId, clientSecret }), repository);

  if (values.search) {
    const names = await service.importByName(values.search);
    console.log(`Importados ${names.length}: ${names.join(', ')}`);
    return;
  }

  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit tiene que ser un entero positivo.');
  const total = await service.importPopular(limit, (saved) => console.log(`${saved} juegos guardados…`));
  console.log(`Listo: ${total} juegos.`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
