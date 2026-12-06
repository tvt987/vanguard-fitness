import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 650,
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter(
          (dep) =>
            !/ProjectDocsDrawer|workbench-deep|physiology-drawer|postprocessing/i.test(
              dep,
            ),
        ),
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('preload-helper')) {
            return 'ui-shared';
          }
          if (
            norm.includes('node_modules/three/examples/jsm/postprocessing/') ||
            norm.includes('node_modules/three/examples/jsm/shaders/')
          ) {
            return 'three-postprocessing';
          }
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
            norm.includes('/src/components/ProjectDocsDrawer') ||
            norm.includes('/docs/')
          ) {
            return 'ProjectDocsDrawer';
          }
          if (norm.includes('/src/components/PhysiologyDrawer')) {
            return 'physiology-drawer';
          }
          if (
            norm.includes('/src/components/Icons') ||
            norm.includes('/src/i18n/')
          ) {
            return 'ui-shared';
          }
          if (
            norm.includes('/src/components/PerformanceReadinessLab') ||
            norm.includes('/src/components/MetabolicLabSection') ||
            norm.includes('/src/components/PeriodizationBuilderLab') ||
            norm.includes('/src/components/TimetableSection') ||
            norm.includes('/src/components/TrainersSection') ||
            norm.includes('/src/components/MembershipSection') ||
            norm.includes('/src/components/PrintableBlueprintSheet') ||
            norm.includes('/src/components/VectorQr')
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
