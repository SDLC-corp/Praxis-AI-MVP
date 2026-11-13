import { Praxis } from '../src/service.js';

// A fixed Friday so every test sees the same school calendar.
export const NOW = Date.parse('2026-11-13T15:00:00Z');

export function makeApp(opts = {}) {
  let now = opts.now ?? NOW;
  const app = new Praxis({ file: null, clock: () => now, ...opts });
  app.setNow = (t) => { now = t; };
  return app;
}

export const leoId = (app) => app.db.students.find((s) => s.first === 'Leo' && s.last === 'Alvarez').id;
export const sofiaId = (app) => app.db.students.find((s) => s.first === 'Sofia' && s.last === 'Alvarez').id;
