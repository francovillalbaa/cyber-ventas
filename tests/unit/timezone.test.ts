import { describe, expect, it } from 'vitest';
import { calculateNextFollowupAt, formatArgentinaDateTime } from '@/lib/timezone';

describe('Seguimientos automáticos en horario comercial de Cyberlink (ARG)', () => {
  it('mantiene +24h si cae en día y horario hábil (Martes 10:30 -> Miércoles 10:30)', () => {
    // 2026-12-22 10:30 ART = 2026-12-22 13:30 UTC (martes)
    const issued = new Date('2026-12-22T13:30:00Z');
    const due = calculateNextFollowupAt(issued);
    expect(formatArgentinaDateTime(due)).toContain('23/12/2026');
    expect(formatArgentinaDateTime(due)).toContain('10:30');
  });

  it('corre Viernes 15:00 al Lunes 08:00 (Sábado cierra a las 12:30)', () => {
    // 2026-12-18 es viernes; 15:00 ART = 18:00 UTC
    const issued = new Date('2026-12-18T18:00:00Z');
    const due = calculateNextFollowupAt(issued);
    expect(formatArgentinaDateTime(due)).toContain('21/12/2026');
    expect(formatArgentinaDateTime(due)).toContain('08:00');
  });

  it('corre Sábado 10:00 al Lunes 08:00 (Domingo cerrado)', () => {
    // 2026-12-19 es sábado; 10:00 ART = 13:00 UTC
    const issued = new Date('2026-12-19T13:00:00Z');
    const due = calculateNextFollowupAt(issued);
    expect(formatArgentinaDateTime(due)).toContain('21/12/2026');
    expect(formatArgentinaDateTime(due)).toContain('08:00');
  });

  it('mantiene Viernes 10:00 -> Sábado 10:00 (dentro del horario de sábado 08:00–12:30)', () => {
    const issued = new Date('2026-12-18T13:00:00Z');
    const due = calculateNextFollowupAt(issued);
    expect(formatArgentinaDateTime(due)).toContain('19/12/2026');
    expect(formatArgentinaDateTime(due)).toContain('10:00');
  });
});
