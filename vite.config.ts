import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
 plugins: [react()],
 base: process.env.VITE_BASE_PATH || './',
 build: {
  rollupOptions: {
   output: {
    manualChunks(id) {
     // The first visit and Tower should never preload the optional relief renderer.
     if (id.includes('/node_modules/three/')) return 'strata-three';
     if (id.includes('/node_modules/')) return 'vendor';
     if (id.includes('/learning-guides/')) return 'guides-' + id.split('/').at(-1)!.replace('.json', '');
     if (id.includes('/src/data/') && id.endsWith('.json')) {
      return `content-${id.split('/').at(-1)!.replace('.json', '')}`;
     }
    }
   }
  }
 }
});
