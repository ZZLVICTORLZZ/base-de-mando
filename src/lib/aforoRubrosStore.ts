// Store compartido entre Monitoreo -> Recaudación -> Administración
// Maneja Aforos, los 8 Rubros Administrativos, Recaudación de Unidades (Utilidades) y Cuentas Cobradas.
import { supabase } from '../modules/core/supabaseClient';

export const RUBROS_ADMIN_LIST = [
  { key: 'mutualidad', label: 'Mutualidad', color: '#3b82f6' },
  { key: 'seguridad', label: 'Seguridad', color: '#8b5cf6' },
  { key: 'operacion_diesel', label: 'Operación Diésel', color: '#f59e0b' },
  { key: 'cobro_pension', label: 'Cobro Pensión', color: '#06b6d4' },
  { key: 'fianza', label: 'Fianza', color: '#ec4899' },
  { key: 'bases', label: 'Bases', color: '#10b981' },
  { key: 'tag', label: 'TAG', color: '#6366f1' },
  { key: 'vale_diesel', label: 'Vale Diésel', color: '#f97316' },
] as const;

export const ADMIN_RUBROS_TABS = [
  { key: 'recaudacion_unidades', label: 'Recaudación de Unidades', color: '#10b981', isUtilidad: true },
  ...RUBROS_ADMIN_LIST.map((r) => ({ ...r, isUtilidad: false })),
] as const;

export type RubroKey = (typeof RUBROS_ADMIN_LIST)[number]['key'];
export type AdminRubroKey = 'recaudacion_unidades' | RubroKey;
export type RubrosMap = Record<RubroKey, number>;

export function makeEmptyRubros(): RubrosMap {
  return {
    mutualidad: 0,
    seguridad: 0,
    operacion_diesel: 0,
    cobro_pension: 0,
    fianza: 0,
    bases: 0,
    tag: 0,
    vale_diesel: 0,
  };
}

export function normalizeRubros(raw?: Partial<Record<string, number>>): RubrosMap {
  const base = makeEmptyRubros();
  if (!raw) return base;
  RUBROS_ADMIN_LIST.forEach((r) => {
    const val = Number(raw[r.key]);
    base[r.key] = !isNaN(val) && val > 0 ? val : 0;
  });
  return base;
}

export function sumRubros(rubros?: Partial<Record<string, number>>): number {
  if (!rubros) return 0;
  return RUBROS_ADMIN_LIST.reduce((acc, r) => acc + (Number(rubros[r.key]) || 0), 0);
}

export async function getCurrentBdmUserName(): Promise<string> {
  try {
    if (localStorage.getItem('apolo11_bypass') === 'true') {
      return 'Admin Bypass';
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return 'Usuario BDM';
    const { data: profile } = await supabase
      .from('profiles')
      .select('nombre, username')
      .eq('id', user.id)
      .single();
    if (profile?.nombre) return profile.nombre;
    if (profile?.username) return `@${profile.username}`;
    if (user.email) return user.email.split('@')[0];
  } catch (e) {
    console.error('Error obteniendo usuario actual:', e);
  }
  return 'Usuario BDM';
}

export interface CuentaRecaudada {
  id: string;
  folioCuenta: string;
  aforoId: string;
  aforoFolio: string;
  fechaAforo: string;
  fechaRecaudacion: string;
  eco: string;
  tarjetaId: string;
  modalidad?: string; // 'A Aforo' | 'A Cuenta'
  operador: string;
  monitoreadoPor?: string;
  recaudadoPor?: string;
  totalPax: number;
  mediasVueltasCount: number;
  ingresoBruto: number;
  totalGastos: number;
  sueldoOperador: number;
  bonosOperador: number;
  saldoNetoAforo: number;
  rubros: RubrosMap;
  totalRubros: number;
  efectivoTotalEntregar: number; // Utilidad (saldoNetoAforo + totalRubros)
}

export interface RubroRegistroRow {
  cuentaId: string;
  folioCuenta: string;
  aforoFolio: string;
  fechaRecaudacion: string;
  fechaAforo: string;
  eco: string;
  modalidad: 'A Cuenta' | 'A Aforo';
  operador: string;
  monitoreadoPor: string;
  recaudadoPor: string;
  montoRubro: number;
  utilidadCuenta: number;
}

export const AFOROS_STORAGE_KEY = 'apolo11_monitoreo_aforos_v1';
export const RECAUDACION_CUENTAS_KEY = 'apolo11_recaudacion_cuentas_v1';

export function loadAforosRaw(): any[] {
  try {
    const saved = localStorage.getItem(AFOROS_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Error leyendo aforos:', e);
  }
  return [];
}

export function saveAforosRaw(list: any[]): void {
  try {
    localStorage.setItem(AFOROS_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.error('Error guardando aforos:', e);
  }
}

export function loadCuentasRecaudadas(): CuentaRecaudada[] {
  try {
    const saved = localStorage.getItem(RECAUDACION_CUENTAS_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Error leyendo cuentas recaudadas:', e);
  }
  return [];
}

export function saveCuentasRecaudadas(list: CuentaRecaudada[]): void {
  try {
    localStorage.setItem(RECAUDACION_CUENTAS_KEY, JSON.stringify(list));
  } catch (e) {
    console.error('Error guardando cuentas recaudadas:', e);
  }
}

export function registrarCuentaRecaudada(cuenta: CuentaRecaudada): CuentaRecaudada[] {
  const current = loadCuentasRecaudadas();
  const next = [cuenta, ...current.filter((c) => c.aforoId !== cuenta.aforoId)];
  saveCuentasRecaudadas(next);

  const aforos = loadAforosRaw();
  const updatedAforos = aforos.map((a) =>
    a.id === cuenta.aforoId
      ? {
          ...a,
          recaudado: true,
          recaudacionId: cuenta.id,
          fechaRecaudacion: cuenta.fechaRecaudacion,
          recaudadoPor: cuenta.recaudadoPor,
        }
      : a
  );
  saveAforosRaw(updatedAforos);

  return next;
}

export function revertirCuentaRecaudada(cuentaId: string): CuentaRecaudada[] {
  const current = loadCuentasRecaudadas();
  const target = current.find((c) => c.id === cuentaId);
  const next = current.filter((c) => c.id !== cuentaId);
  saveCuentasRecaudadas(next);

  if (target) {
    const aforos = loadAforosRaw();
    const updatedAforos = aforos.map((a) =>
      a.id === target.aforoId
        ? {
            ...a,
            recaudado: false,
            recaudacionId: undefined,
            fechaRecaudacion: undefined,
            recaudadoPor: undefined,
          }
        : a
    );
    saveAforosRaw(updatedAforos);
  }

  return next;
}

export function resolveModalidadLabel(modalidad?: string, fallbackACuenta?: boolean): 'A Cuenta' | 'A Aforo' {
  const m = String(modalidad || '').toLowerCase();
  if (m.includes('cuenta') && !m.includes('aforo')) return 'A Cuenta';
  if (m.includes('aforo')) return 'A Aforo';
  return fallbackACuenta ? 'A Cuenta' : 'A Aforo';
}

export function matchesDateRange(dateStr: string | undefined, desde?: string, hasta?: string): boolean {
  if (!desde && !hasta) return true;
  if (!dateStr) return false;
  const iso = dateStr.slice(0, 10);
  if (desde && iso < desde) return false;
  if (hasta && iso > hasta) return false;
  return true;
}

export function getRegistrosPorRubro(
  rubroKey: AdminRubroKey,
  fechaDesde?: string,
  fechaHasta?: string
): RubroRegistroRow[] {
  const cuentas = loadCuentasRecaudadas();
  const rows: RubroRegistroRow[] = [];

  cuentas.forEach((c) => {
    const inRange =
      matchesDateRange(c.fechaRecaudacion, fechaDesde, fechaHasta) ||
      matchesDateRange(c.fechaAforo, fechaDesde, fechaHasta);
    if ((fechaDesde || fechaHasta) && !inRange) {
      return;
    }
    const utilidadPura = Number(c.saldoNetoAforo) || 0;
    const modLabel = resolveModalidadLabel(c.modalidad, c.mediasVueltasCount === 0 && c.totalPax === 0);

    if (rubroKey === 'recaudacion_unidades') {
      rows.push({
        cuentaId: c.id,
        folioCuenta: c.folioCuenta,
        aforoFolio: c.aforoFolio,
        fechaRecaudacion: c.fechaRecaudacion,
        fechaAforo: c.fechaAforo,
        eco: c.eco,
        modalidad: modLabel,
        operador: c.operador,
        monitoreadoPor: c.monitoreadoPor || 'Sin registro',
        recaudadoPor: c.recaudadoPor || 'Sin registro',
        montoRubro: utilidadPura,
        utilidadCuenta: utilidadPura,
      });
      return;
    }

    const monto = Number(c.rubros?.[rubroKey]) || 0;
    if (monto > 0) {
      rows.push({
        cuentaId: c.id,
        folioCuenta: c.folioCuenta,
        aforoFolio: c.aforoFolio,
        fechaRecaudacion: c.fechaRecaudacion,
        fechaAforo: c.fechaAforo,
        eco: c.eco,
        modalidad: modLabel,
        operador: c.operador,
        monitoreadoPor: c.monitoreadoPor || 'Sin registro',
        recaudadoPor: c.recaudadoPor || 'Sin registro',
        montoRubro: monto,
        utilidadCuenta: utilidadPura,
      });
    }
  });
  return rows;
}
