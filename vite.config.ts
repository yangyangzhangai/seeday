import { configDefaults, type UserConfig as VitestConfig } from 'vitest/config';
import { defineConfig, type UserConfig } from 'vite';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { youwareVitePlugin } from '@youware/vite-plugin-react';

const paymentMode = process.env.VITE_PAYMENT_MODE === 'stripe' ? 'stripe' : 'iap';
const paymentAlias = paymentMode === 'iap'
  ? path.resolve(__dirname, './src/services/payment/iap')
  : path.resolve(__dirname, './src/services/payment/stripe');

// https://vite.dev/config/
const config: UserConfig & Pick<VitestConfig, 'test'> = {
  test: {
    exclude: [...configDefaults.exclude, '**/.claude/worktrees/**'],
  },
  plugins: [youwareVitePlugin(), react()],
  resolve: {
    alias: {
      '@payment': paymentAlias,
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  build: {
    sourcemap: false,
  },
  base: '/',
};

export default defineConfig(config);
