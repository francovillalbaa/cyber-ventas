import { describe, expect, it } from 'vitest';
import { checkPcCompatibility } from '@/modules/products/compatibility';

describe('Verificador de compatibilidad de armado de PC', () => {
  it('detecta incompatibilidad de socket AM5 vs AM4', () => {
    const warnings = checkPcCompatibility([
      { name: 'Ryzen 5 7600X', pcSlot: 'CPU', specs: { socket: 'AM5' } },
      { name: 'B550M-A', pcSlot: 'MOTHERBOARD', specs: { socket: 'AM4', ram_type: 'DDR4' } }
    ]);
    expect(warnings.some((w) => w.code === 'SOCKET_MISMATCH')).toBe(true);
  });

  it('detecta incompatibilidad DDR5 vs DDR4', () => {
    const warnings = checkPcCompatibility([
      { name: 'B550M-A', pcSlot: 'MOTHERBOARD', specs: { socket: 'AM4', ram_type: 'DDR4' } },
      { name: '16GB DDR5', pcSlot: 'RAM', specs: { ram_type: 'DDR5' } }
    ]);
    expect(warnings.some((w) => w.code === 'RAM_MISMATCH')).toBe(true);
  });

  it('no genera alertas cuando los componentes son compatibles', () => {
    const warnings = checkPcCompatibility([
      { name: 'Ryzen 5 7600X', pcSlot: 'CPU', specs: { socket: 'AM5', tdp_watts: 105 } },
      { name: 'B650M DS3H', pcSlot: 'MOTHERBOARD', specs: { socket: 'AM5', ram_type: 'DDR5', form_factor: 'mATX' } },
      { name: '16GB DDR5', pcSlot: 'RAM', specs: { ram_type: 'DDR5' } },
      { name: 'Gabinete ATX', pcSlot: 'CASE', specs: { form_factor: 'ATX' } },
      { name: 'Fuente 650W', pcSlot: 'PSU', specs: { psu_watts: 650 } }
    ]);
    expect(warnings).toHaveLength(0);
  });
});
