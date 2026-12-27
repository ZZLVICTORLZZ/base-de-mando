import { supabase } from '../services/supabaseClient';

function normalizeBaseKey(name: string): string {
  const l = (name || '').toLowerCase();
  if (l.includes('puente') || l.includes('mexiquense')) return 'puente';
  if (l.includes('jardin')) return 'jardines';
  if (l.includes('lago')) return 'lagos';
  if (l.includes('indios')) return 'indios';
  if (l.includes('nuevos') || l.includes('paseos')) return 'nuevos';
  return l.trim();
}

function getLocalDateISO(d: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Mexico_City',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (y && m && day) return `${y}-${m}-${day}`;
  } catch {}
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function normalizeFecha(raw?: string): string | null {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [dd, mm, yyyy] = raw.split('/');
    return `${yyyy}-${mm}-${dd}`;
  }
  return null;
}

function extractBaseName(record: any): string {
  const parts = String(record?.creado_por || '').split('|');
  if (parts.length > 1 && parts[1].trim()) return parts[1].trim();
  const rel = record?.plantillas_predeterminadas;
  return (Array.isArray(rel) ? rel[0]?.name : rel?.name) || '';
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Calcula el promedio preciso de pasajeros (PAX) para un día de la semana y base específica:
 * 1. Combina historial de `roles_del_dia` ([OTP]%) y `tablas_treal` tomando por cada fecha
 *    la fuente más completa (evita doble conteo y evita que pruebas vacías en TREAL borren el día real).
 * 2. Empareja por Base + Día de la semana (Lun con Lun, ..., Dom con Dom) sin romperse por el nombre de plantilla.
 * 3. Filtra hojas incompletas / pruebas descartando días con < 8 unidades capturadas y días < 65% de la mediana.
 * 4. Promedia las últimas 5 jornadas completas recientes (ventana de 120 días).
 */
export async function calcularPaxPromedioDia(
  baseName: string,
  fechaStr?: string
): Promise<number> {
  try {
    if (!baseName) return 0;
    const targetBaseKey = normalizeBaseKey(baseName);
    if (!targetBaseKey) return 0;

    const targetDateStr = normalizeFecha(fechaStr) || getLocalDateISO();
    const targetDate = new Date(targetDateStr + 'T12:00:00');
    const targetDayOfWeek = targetDate.getDay();

    const limitDate = new Date(targetDate);
    limitDate.setDate(limitDate.getDate() - 120);
    const dateLimitStr = getLocalDateISO(limitDate);

    const [otpRes, trealRes] = await Promise.all([
      supabase
        .from('roles_del_dia')
        .select('fecha, rows, creado_por, plantillas_predeterminadas(name)')
        .gte('fecha', dateLimitStr)
        .lt('fecha', targetDateStr)
        .ilike('creado_por', '[OTP]%'),
      supabase
        .from('tablas_treal')
        .select('fecha, rows, creado_por, plantillas_predeterminadas(name)')
        .gte('fecha', dateLimitStr)
        .lt('fecha', targetDateStr),
    ]);

    const byDate: Record<string, { otpPax: number; otpWP: number; trealPax: number; trealWP: number }> = {};

    const accumulate = (list: any[] | null | undefined, source: 'OTP' | 'TREAL') => {
      if (!list) return;
      for (const rec of list) {
        const recBaseKey = normalizeBaseKey(extractBaseName(rec));
        if (recBaseKey !== targetBaseKey) continue;

        const fecha = normalizeFecha(rec.fecha);
        if (!fecha || fecha >= targetDateStr) continue;

        const rows = (Array.isArray(rec.rows) ? rec.rows : []).filter((r: any) => r && !r.isGhost);
        let sumPax = 0;
        let withPax = 0;
        for (const row of rows) {
          const rawStr = String(row.pax ?? '').trim();
          if (!rawStr) continue;
          const p = parseInt(rawStr.replace(/[^0-9]/g, ''), 10);
          if (!isNaN(p) && p > 0 && p <= 120) {
            sumPax += p;
            withPax += 1;
          }
        }

        if (!byDate[fecha]) {
          byDate[fecha] = { otpPax: 0, otpWP: 0, trealPax: 0, trealWP: 0 };
        }
        if (source === 'OTP') {
          byDate[fecha].otpPax += sumPax;
          byDate[fecha].otpWP += withPax;
        } else {
          byDate[fecha].trealPax += sumPax;
          byDate[fecha].trealWP += withPax;
        }
      }
    };

    accumulate(otpRes.data, 'OTP');
    accumulate(trealRes.data, 'TREAL');

    const dailyEntries = Object.entries(byDate)
      .map(([fecha, v]) => {
        const useTreal = v.trealPax >= v.otpPax;
        return {
          fecha,
          dow: new Date(fecha + 'T12:00:00').getDay(),
          pax: useTreal ? v.trealPax : v.otpPax,
          withPax: useTreal ? v.trealWP : v.otpWP,
        };
      })
      .filter((e) => e.pax > 0)
      .sort((a, b) => a.fecha.localeCompare(b.fecha));

    if (dailyEntries.length === 0) return 0;

    // 1. Preferir mismo día de la semana con jornadas completas (>= 8 unidades con PAX)
    const sameWeekdayComplete = dailyEntries.filter(
      (e) => e.dow === targetDayOfWeek && e.withPax >= 8
    );

    if (sameWeekdayComplete.length > 0) {
      const median = computeMedian(sameWeekdayComplete.map((e) => e.pax));
      const clean = sameWeekdayComplete.filter((e) => e.pax >= median * 0.65);
      const pool = clean.length > 0 ? clean : sameWeekdayComplete;
      const recent = pool.slice(-5);
      return Math.round(recent.reduce((sum, e) => sum + e.pax, 0) / recent.length);
    }

    // 2. Fallback para bases nuevas (ej. Jardines / Puente Mexiquense) sin historial de ese día de semana aún
    const anyComplete = dailyEntries.filter((e) => e.withPax >= 8);
    const fallbackPool = anyComplete.length > 0 ? anyComplete : dailyEntries;
    const median = computeMedian(fallbackPool.map((e) => e.pax));
    const cleanFallback = fallbackPool.filter((e) => e.pax >= median * 0.65);
    const finalPool = (cleanFallback.length > 0 ? cleanFallback : fallbackPool).slice(-5);
    return finalPool.length > 0
      ? Math.round(finalPool.reduce((sum, e) => sum + e.pax, 0) / finalPool.length)
      : 0;
  } catch (e) {
    console.log('Error calculando pax promedio dia:', e);
    return 0;
  }
}
