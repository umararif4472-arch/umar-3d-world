import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Served from the portfolio site under /world/ (and standalone at the
  // preview domain root via its own hosting rewrite copy).
  base: '/world/',
  plugins: [react(), tailwindcss()],
});
