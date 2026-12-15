import { createApp } from './app.ts';
import { config } from './shared/config.ts';
import { db } from './shared/db.ts';

const server = createApp(db).listen(config.PORT, (error) => {
  if (error) throw error;
  console.log(`API en http://localhost:${config.PORT} · docs en /docs`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => void db.$disconnect()));
}
