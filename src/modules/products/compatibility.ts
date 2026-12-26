export type PcSlot =
  | 'CPU'
  | 'MOTHERBOARD'
  | 'RAM'
  | 'GPU'
  | 'STORAGE'
  | 'PSU'
  | 'CASE'
  | 'COOLING'
  | 'PERIPHERAL'
  | 'OTHER';

export const PC_SLOT_LABELS: Record<PcSlot, string> = {
  CPU: 'Procesador',
  MOTHERBOARD: 'Motherboard',
  RAM: 'Memoria RAM',
  GPU: 'Placa de video',
  STORAGE: 'Almacenamiento',
  PSU: 'Fuente',
  CASE: 'Gabinete',
  COOLING: 'Refrigeración',
  PERIPHERAL: 'Periféricos',
  OTHER: 'Otros'
};

export interface ProductSpecs {
  socket?: string;
  ram_type?: string;
  form_factor?: string;
  tdp_watts?: number;
  psu_watts?: number;
  [key: string]: unknown;
}

export interface PcComponentItem {
  name: string;
  pcSlot: PcSlot | null;
  specs: ProductSpecs;
}

export interface CompatibilityWarning {
  code: 'SOCKET_MISMATCH' | 'RAM_MISMATCH' | 'FORM_FACTOR_MISMATCH' | 'PSU_LOW';
  message: string;
}

const CASE_FORM_FACTOR_SUPPORT: Record<string, string[]> = {
  'E-ATX': ['E-ATX', 'ATX', 'MATX', 'MICRO-ATX', 'ITX', 'MINI-ITX'],
  ATX: ['ATX', 'MATX', 'MICRO-ATX', 'ITX', 'MINI-ITX'],
  MATX: ['MATX', 'MICRO-ATX', 'ITX', 'MINI-ITX'],
  'MICRO-ATX': ['MATX', 'MICRO-ATX', 'ITX', 'MINI-ITX'],
  ITX: ['ITX', 'MINI-ITX'],
  'MINI-ITX': ['ITX', 'MINI-ITX']
};

/**
 * Verificación preventiva de compatibilidad para armados de PC.
 * Es informativa (no bloquea el presupuesto) y solo advierte cuando existen specs cargadas.
 */
export function checkPcCompatibility(items: PcComponentItem[]): CompatibilityWarning[] {
  const warnings: CompatibilityWarning[] = [];

  const cpu = items.find((i) => i.pcSlot === 'CPU');
  const motherboard = items.find((i) => i.pcSlot === 'MOTHERBOARD');
  const rams = items.filter((i) => i.pcSlot === 'RAM');
  const pcCase = items.find((i) => i.pcSlot === 'CASE');
  const psu = items.find((i) => i.pcSlot === 'PSU');
  const gpu = items.find((i) => i.pcSlot === 'GPU');

  if (cpu?.specs.socket && motherboard?.specs.socket) {
    const cSock = String(cpu.specs.socket).trim().toUpperCase();
    const mSock = String(motherboard.specs.socket).trim().toUpperCase();
    if (cSock !== mSock) {
      warnings.push({
        code: 'SOCKET_MISMATCH',
        message: `Incompatibilidad de socket: ${cpu.name} (${cSock}) no coincide con ${motherboard.name} (${mSock}).`
      });
    }
  }

  if (motherboard?.specs.ram_type) {
    const mRam = String(motherboard.specs.ram_type).trim().toUpperCase();
    for (const ram of rams) {
      if (ram.specs.ram_type) {
        const rRam = String(ram.specs.ram_type).trim().toUpperCase();
        if (rRam !== mRam) {
          warnings.push({
            code: 'RAM_MISMATCH',
            message: `Memoria incompatible: ${ram.name} es ${rRam}, pero ${motherboard.name} soporta ${mRam}.`
          });
        }
      }
    }
  }

  if (pcCase?.specs.form_factor && motherboard?.specs.form_factor) {
    const caseFF = String(pcCase.specs.form_factor).trim().toUpperCase();
    const mbFF = String(motherboard.specs.form_factor).trim().toUpperCase();
    const supported = CASE_FORM_FACTOR_SUPPORT[caseFF];
    if (supported && !supported.includes(mbFF)) {
      warnings.push({
        code: 'FORM_FACTOR_MISMATCH',
        message: `Tamaño incompatible: gabinete ${pcCase.name} (${caseFF}) podría no admitir motherboard ${motherboard.name} (${mbFF}).`
      });
    }
  }

  if (psu?.specs.psu_watts && (cpu?.specs.tdp_watts || gpu?.specs.tdp_watts)) {
    const estimated =
      Number(cpu?.specs.tdp_watts ?? 65) + Number(gpu?.specs.tdp_watts ?? 0) + 120;
    const watts = Number(psu.specs.psu_watts);
    if (watts < estimated + 100) {
      warnings.push({
        code: 'PSU_LOW',
        message: `Potencia ajustada: consumo estimado ~${estimated}W frente a fuente ${psu.name} (${watts}W).`
      });
    }
  }

  return warnings;
}
