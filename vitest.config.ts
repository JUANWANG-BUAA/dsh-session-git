import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.client.test.tsx'],
    restoreMocks: true,
  },
  plugins: [{
    name: 'css-modules-stub',
    transform(_code, id) {
      if (!id.endsWith('.module.css')) return undefined
      return {
        code: 'export default new Proxy({}, { get: (_t, key) => key });',
        map: null,
      }
    },
  }],
})
