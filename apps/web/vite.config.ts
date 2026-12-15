import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Mismo origen que la API: la cookie de sesión funciona sin CORS.
    proxy: { '/api': 'http://localhost:3001' },
  },
});
