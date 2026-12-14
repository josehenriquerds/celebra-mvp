// Matchers de DOM só fazem sentido (e só carregam) no ambiente jsdom;
// testes com `@vitest-environment node` (ex.: criptografia com jose) pulam esta parte.
if (typeof window !== 'undefined') {
  await import('@testing-library/jest-dom/vitest')
}

export {}
