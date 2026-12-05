import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('node_modules/three/')) {
            return 'three';
          }
          if (
            norm.includes('node_modules/react/') ||
            norm.includes('node_modules/react-dom/') ||
            norm.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (norm.includes('/src/graphics/')) {
            return 'graphics-aaa';
          }
          if (
            norm.includes('/src/components/PhysiologyDrawer') ||
            norm.includes('/src/components/PerformanceReadinessLab') ||
            norm.includes('/src/components/MetabolicLabSection') ||
            norm.includes('/src/components/PeriodizationBuilderLab') ||
            norm.includes('/src/components/TimetableSection') ||
            norm.includes('/src/components/TrainersSection') ||
            norm.includes('/src/components/MembershipSection') ||
            norm.includes('/src/components/PrintableBlueprintSheet')
          ) {
            return 'workbench-deep';
          }
          if (norm.includes('/src/engines/')) {
            return 'engines';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts'],
  },
});
