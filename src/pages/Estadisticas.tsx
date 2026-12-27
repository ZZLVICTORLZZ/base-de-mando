import { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  TrendingUp,
  TrendingDown,
  Clock,
  Calendar,
  BarChart3,
  RefreshCw,
  Zap,
  Users,
  MapPin,
  Lightbulb,
  Flame,
  Moon,
  Grid,
  Table as TableIcon,
  Sun,
  Sunset,
  Database,
  Gauge,
  Bus,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  Award,
} from 'lucide-react';
import { supabase } from '../modules/core/supabaseClient';
import { getTrealBase } from '../lib/trealUtils';
import './Estadisticas.css';

interface RawRow {
  no?: number | string;
  horario?: string;
  frec?: string;
  eco?: string;
  pax?: number | string;
  aborx?: number | string;
  pasajeros?: number | string;
  aforo?: number | string;
  isGhost?: boolean;
  ruta?: string;
}

const ABORX_BASES = ['Jardines', 'Lagos 2', 'Puente Mexiquense'] as const;
const BASE_ACCENT_COLORS: Record<string, string> = {
  'Nuevos Paseos': '#f97316',
  Jardines: '#a855f7',
  'Lagos 2': '#3b82f6',
  'Puente Mexiquense': '#f43f5e',
  'Indios Verdes': '#10b981',
};

const MONTH_NAMES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

function normalizeBaseName(baseName: string, creadoPor = ''): string {
  const combined = `${baseName || ''} ${creadoPor || ''}`.toLowerCase();
  if (combined.includes('puente') || combined.includes('mexiquense')) return 'Puente Mexiquense';
  if (combined.includes('jardin')) return 'Jardines';
  if (combined.includes('lago')) return 'Lagos 2';
  if (combined.includes('indios')) return 'Indios Verdes';
  if (combined.includes('nuevos') || combined.includes('paseos')) return 'Nuevos Paseos';
  return (baseName || 'Base General').trim();
}

function matchesSelectedBase(selectedBase: string, canonicalBase: string): boolean {
  if (selectedBase === 'TODAS') return true;
  const target = selectedBase.toLowerCase();
  const c = canonicalBase.toLowerCase();
  if (target.includes('puente')) return c.includes('puente');
  if (target.includes('jardin')) return c.includes('jardin');
  if (target.includes('lago')) return c.includes('lago');
  if (target.includes('indios')) return c.includes('indios');
  if (target.includes('nuevos')) return c.includes('nuevos');
  return c === target;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const mIdx = parseInt(m, 10) - 1;
  return `${MONTH_NAMES[mIdx] || m} ${y.slice(2)}`;
}

function formatDateShortES(iso: string): string {
  const [y, m, d] = iso.split('-');
  const mIdx = parseInt(m, 10) - 1;
  return `${d} ${MONTH_NAMES[mIdx] || m} ${y.slice(2)}`;
}

interface RawTableRecord {
  id: string;
  source: 'OTP' | 'TREAL';
  fecha: string;
  baseName: string;
  creado_por: string;
  rows: RawRow[];
}

const DAYS_ORDER = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
const SHORT_DAYS: Record<string, string> = {
  Lunes: 'Lun',
  Martes: 'Mar',
  Miércoles: 'Mié',
  Jueves: 'Jue',
  Viernes: 'Vie',
  Sábado: 'Sáb',
  Domingo: 'Dom',
};

const DAY_COLORS: Record<string, string> = {
  Lunes: '#3b82f6',
  Martes: '#a855f7',
  Miércoles: '#06b6d4',
  Jueves: '#ec4899',
  Viernes: '#10b981',
  Sábado: '#f59e0b',
  Domingo: '#ef4444',
};

const HOURS_LIST = Array.from({ length: 21 }, (_, i) => {
  const h = (i + 4) % 24;
  return `${String(h).padStart(2, '0')}:00`;
});

function formatHourShort(hourStr: string): string {
  const h = parseInt(hourStr.split(':')[0], 10);
  if (h === 0) return '12 AM';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

function formatHourRange(hourStr: string): string {
  const h = parseInt(hourStr.split(':')[0], 10);
  const next = (h + 1) % 24;
  return `${String(h).padStart(2, '0')}:00 - ${String(next).padStart(2, '0')}:00`;
}

type SlotInterval = 15 | 20 | 30 | 60;

function getSlotMeta(interval: SlotInterval) {
  const count = 60 / interval;
  const indices = Array.from({ length: count }, (_, i) => i);
  const marks = indices.map((i) => `:${String(i * interval).padStart(2, '0')}`);
  const shortLabels =
    interval === 60
      ? ['Hora completa']
      : indices.map((i) => {
          const start = String(i * interval).padStart(2, '0');
          const endMin = (i + 1) * interval;
          const end = endMin === 60 ? '00' : String(endMin).padStart(2, '0');
          return `:${start} - :${end}`;
        });
  return { count, indices, marks, shortLabels };
}

function formatSlotRange(hourStr: string, slotIdx: number, interval: SlotInterval): string {
  const h = parseInt(hourStr.split(':')[0], 10);
  const hh = String(h).padStart(2, '0');
  const nextH = String((h + 1) % 24).padStart(2, '0');
  const startM = String(slotIdx * interval).padStart(2, '0');
  const endTotal = (slotIdx + 1) * interval;
  if (endTotal >= 60) {
    return `${hh}:${startM} - ${nextH}:00`;
  }
  return `${hh}:${startM} - ${hh}:${String(endTotal).padStart(2, '0')}`;
}

function getTodayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function normalizeDateStr(rawFecha?: string, createdAt?: string): string {
  if (rawFecha && /^\d{4}-\d{2}-\d{2}/.test(rawFecha)) return rawFecha.slice(0, 10);
  if (rawFecha && /^\d{2}\/\d{2}\/\d{4}$/.test(rawFecha)) {
    const [dd, mm, yyyy] = rawFecha.split('/');
    return `${yyyy}-${mm}-${dd}`;
  }
  if (createdAt) return createdAt.slice(0, 10);
  return getTodayISO();
}

function extractOtpBase(rol: any): string {
  if (rol?.creado_por && String(rol.creado_por).includes('|')) {
    const p = String(rol.creado_por).split('|')[1]?.trim();
    if (p) return p;
  }
  const rel = rol?.plantillas_predeterminadas;
  const fromRel = Array.isArray(rel) ? rel[0]?.name : rel?.name;
  return fromRel || 'Base General';
}

function parsePax(row: RawRow): number | null {
  const raw = row.pax ?? row.pasajeros ?? row.aforo;
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const num = parseInt(String(raw).replace(/[^0-9]/g, ''), 10);
  if (isNaN(num) || num < 0 || num > 120) return null;
  return num;
}

function parseAborx(row: RawRow): number | null {
  const raw = row.aborx;
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const num = parseInt(String(raw).replace(/[^0-9]/g, ''), 10);
  if (isNaN(num) || num < 0 || num > 120) return null;
  return num;
}

function parseTimeMinutes(horario?: string): { h: number; m: number; totalMins: number } | null {
  if (!horario || !horario.includes(':') || horario === '--:--') return null;
  const [hStr, mStr] = horario.trim().split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return { h, m, totalMins: h * 60 + m };
}

function getDayNameFromISO(fechaISO: string): string {
  const d = new Date(fechaISO + 'T12:00:00');
  const idx = (d.getDay() + 6) % 7; // Lunes = 0
  return DAYS_ORDER[idx] || 'Lunes';
}

export function Estadisticas() {
  const [viewMode, setViewMode] = useState<'resumen' | 'mesesAborx' | 'turnos20' | 'heatmap' | 'tabla'>('resumen');
  const [monthlyMetric, setMonthlyMetric] = useState<'total' | 'promedio'>('total');
  const [slotInterval, setSlotInterval] = useState<SlotInterval>(20);
  const [slot20Filter, setSlot20Filter] = useState<'todos' | 'optimos30' | 'parciales22'>('todos');
  const [dataSource, setDataSource] = useState<'AMBAS' | 'TREAL' | 'OTP'>('AMBAS');
  const [selectedBase, setSelectedBase] = useState<string>('TODAS');
  const [selectedDay, setSelectedDay] = useState<string>('TODOS');
  const [datePreset, setDatePreset] = useState<'7d' | '30d' | 'all' | 'custom'>('30d');
  const [fechaInicio, setFechaInicio] = useState<string>(() => getTodayISO(-30));
  const [fechaFin, setFechaFin] = useState<string>(() => getTodayISO(0));
  const [loading, setLoading] = useState<boolean>(false);

  const [allRecords, setAllRecords] = useState<RawTableRecord[]>([]);
  const [unidadesCapMap, setUnidadesCapMap] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchAllLogisticsData();
  }, []);

  const applyDatePreset = (preset: '7d' | '30d' | 'all') => {
    setDatePreset(preset);
    if (preset === '7d') {
      setFechaInicio(getTodayISO(-7));
      setFechaFin(getTodayISO(0));
    } else if (preset === '30d') {
      setFechaInicio(getTodayISO(-30));
      setFechaFin(getTodayISO(0));
    } else {
      setFechaInicio('');
      setFechaFin('');
    }
  };

  const fetchAllLogisticsData = async () => {
    setLoading(true);
    try {
      const [otpRes, trealRes, unidadesRes] = await Promise.all([
        supabase
          .from('roles_del_dia')
          .select('id, fecha, created_at, creado_por, rows, plantillas_predeterminadas(name)')
          .ilike('creado_por', '[OTP]%')
          .order('fecha', { ascending: false })
          .limit(2000),
        supabase
          .from('tablas_treal')
          .select('id, fecha, created_at, creado_por, rows, plantillas_predeterminadas(name)')
          .order('fecha', { ascending: false })
          .limit(2000),
        supabase.from('unidades').select('numero, capacidad, pasajeros, aforo, asientos'),
      ]);

      const capMap: Record<string, number> = {};
      (unidadesRes.data || []).forEach((u: any) => {
        const key = String(u.numero || '').replace(/[^0-9]/g, '');
        const cap = Number(u.capacidad || u.pasajeros || u.aforo || u.asientos || 0);
        if (key && cap > 0) capMap[key] = cap;
      });
      setUnidadesCapMap(capMap);

      const normalized: RawTableRecord[] = [];

      (trealRes.data || []).forEach((t: any) => {
        normalized.push({
          id: `treal_${t.id}`,
          source: 'TREAL',
          fecha: normalizeDateStr(t.fecha, t.created_at),
          baseName: normalizeBaseName(getTrealBase(t), t.creado_por || ''),
          creado_por: t.creado_por || '',
          rows: Array.isArray(t.rows) ? t.rows : [],
        });
      });

      (otpRes.data || []).forEach((r: any) => {
        normalized.push({
          id: `otp_${r.id}`,
          source: 'OTP',
          fecha: normalizeDateStr(r.fecha, r.created_at),
          baseName: normalizeBaseName(extractOtpBase(r), r.creado_por || ''),
          creado_por: r.creado_por || '',
          rows: Array.isArray(r.rows) ? r.rows : [],
        });
      });

      setAllRecords(normalized);
    } catch (e) {
      console.error('Error cargando datos logísticos:', e);
    } finally {
      setLoading(false);
    }
  };

  // =========================================================================
  // MOTOR LOGÍSTICO REAL — Cálculos por Día, Hora Pico, Hora Muerta, 30-min, Ocupación
  // =========================================================================
  const logistics = useMemo(() => {
    // Deduplicación inteligente sobre TODA la historia para la fuente elegida:
    // En modo AMBAS, para cada fecha+base elegimos la fuente (TREAL vs OTP) con mayor volumen real de PAX/ABORX
    // para que una prueba incompleta en TREAL jamás opaque un día completo de ~1,500 pax en OTP (ni viceversa).
    const sourceRecordsAllDates = allRecords.filter((rec) => {
      if (dataSource !== 'AMBAS' && rec.source !== dataSource) return false;
      return true;
    });

    const sourceWinnerByDateBase: Record<string, 'TREAL' | 'OTP'> = {};
    if (dataSource === 'AMBAS') {
      const totalsByKey: Record<string, { treal: number; otp: number }> = {};
      sourceRecordsAllDates.forEach((rec) => {
        const key = `${rec.fecha}__${rec.baseName.toLowerCase().trim()}`;
        if (!totalsByKey[key]) totalsByKey[key] = { treal: 0, otp: 0 };
        const recTotal = rec.rows.reduce((s, r) => {
          if (!r || r.isGhost) return s;
          return s + (parsePax(r) ?? 0) + (parseAborx(r) ?? 0);
        }, 0);
        if (rec.source === 'TREAL') totalsByKey[key].treal += recTotal;
        else totalsByKey[key].otp += recTotal;
      });
      Object.entries(totalsByKey).forEach(([key, v]) => {
        sourceWinnerByDateBase[key] = v.treal >= v.otp && v.treal > 0 ? 'TREAL' : 'OTP';
      });
    }

    const dedupedAllDates = sourceRecordsAllDates.filter((rec) => {
      if (dataSource === 'AMBAS') {
        const key = `${rec.fecha}__${rec.baseName.toLowerCase().trim()}`;
        const winner = sourceWinnerByDateBase[key];
        if (winner && rec.source !== winner) return false;
      }
      return true;
    });

    // 1. Filtrar por Base y Rango de Fechas para las métricas principales
    const effectiveRecords = dedupedAllDates.filter((rec) => {
      if (!matchesSelectedBase(selectedBase, rec.baseName)) return false;
      if (fechaInicio && rec.fecha < fechaInicio) return false;
      if (fechaFin && rec.fecha > fechaFin) return false;
      return true;
    });

    // 1b. Comparativo Mensual (usa todo el histórico de la fuente + base seleccionada para ver en qué meses hay más pasaje)
    const monthlyMap: Record<
      string,
      { ym: string; totalPax: number; totalAborx: number; corridas: number; dates: Set<string> }
    > = {};

    dedupedAllDates
      .filter((rec) => matchesSelectedBase(selectedBase, rec.baseName))
      .forEach((rec) => {
        const ym = rec.fecha.slice(0, 7);
        if (!/^\d{4}-\d{2}$/.test(ym)) return;
        const validRows = rec.rows.filter((r) => r && !r.isGhost && parseTimeMinutes(r.horario) !== null);
        if (validRows.length === 0) return;

        if (!monthlyMap[ym]) {
          monthlyMap[ym] = { ym, totalPax: 0, totalAborx: 0, corridas: 0, dates: new Set() };
        }
        monthlyMap[ym].dates.add(rec.fecha);
        validRows.forEach((row) => {
          monthlyMap[ym].corridas += 1;
          monthlyMap[ym].totalPax += parsePax(row) ?? 0;
          monthlyMap[ym].totalAborx += parseAborx(row) ?? 0;
        });
      });

    const monthlySummaries = Object.values(monthlyMap)
      .sort((a, b) => a.ym.localeCompare(b.ym))
      .map((m) => {
        const daysCount = Math.max(1, m.dates.size);
        return {
          ym: m.ym,
          label: formatMonthLabel(m.ym),
          totalPax: m.totalPax,
          totalAborx: m.totalAborx,
          avgPaxDay: Math.round(m.totalPax / daysCount),
          avgAborxDay: Math.round(m.totalAborx / daysCount),
          daysCount: m.dates.size,
          corridas: m.corridas,
        };
      });

    const maxMonthTotalPax = Math.max(...monthlySummaries.map((m) => m.totalPax), 1);
    const maxMonthAvgPax = Math.max(...monthlySummaries.map((m) => m.avgPaxDay), 1);
    const strongestMonthTotal =
      [...monthlySummaries].sort((a, b) => b.totalPax - a.totalPax)[0] || null;
    const strongestMonthAvg =
      [...monthlySummaries].sort((a, b) => b.avgPaxDay - a.avgPaxDay)[0] || null;

    // 1c. Cierre diario de ABORX por Base (usa el rango de fechas activo sobre TODAS las bases de la fuente)
    const periodAllBasesRecords = dedupedAllDates.filter((rec) => {
      if (fechaInicio && rec.fecha < fechaInicio) return false;
      if (fechaFin && rec.fecha > fechaFin) return false;
      return true;
    });

    type BaseAborxAcc = {
      base: string;
      totalAborx: number;
      totalPax: number;
      dates: Set<string>;
      latestDate: string;
      latestAborx: number;
      latestPax: number;
    };

    const baseAborxMap: Record<string, BaseAborxAcc> = {};
    ABORX_BASES.forEach((b) => {
      baseAborxMap[b] = {
        base: b,
        totalAborx: 0,
        totalPax: 0,
        dates: new Set(),
        latestDate: '',
        latestAborx: 0,
        latestPax: 0,
      };
    });

    const dailyClosingMap: Record<
      string,
      {
        fecha: string;
        dayName: string;
        byBaseAborx: Record<string, number>;
        byBasePax: Record<string, number>;
        totalAborx: number;
        totalPax: number;
      }
    > = {};

    periodAllBasesRecords.forEach((rec) => {
      const validRows = rec.rows.filter((r) => r && !r.isGhost && parseTimeMinutes(r.horario) !== null);
      if (validRows.length === 0) return;

      const rowAborxSum = validRows.reduce((acc, r) => acc + (parseAborx(r) ?? 0), 0);
      const rowPaxSum = validRows.reduce((acc, r) => acc + (parsePax(r) ?? 0), 0);
      const bName = rec.baseName;

      if (!dailyClosingMap[rec.fecha]) {
        dailyClosingMap[rec.fecha] = {
          fecha: rec.fecha,
          dayName: getDayNameFromISO(rec.fecha),
          byBaseAborx: { Jardines: 0, 'Lagos 2': 0, 'Puente Mexiquense': 0 },
          byBasePax: {},
          totalAborx: 0,
          totalPax: 0,
        };
      }
      const dEntry = dailyClosingMap[rec.fecha];
      dEntry.byBaseAborx[bName] = (dEntry.byBaseAborx[bName] || 0) + rowAborxSum;
      dEntry.byBasePax[bName] = (dEntry.byBasePax[bName] || 0) + rowPaxSum;
      dEntry.totalAborx += rowAborxSum;
      dEntry.totalPax += rowPaxSum;

      if (baseAborxMap[bName]) {
        const acc = baseAborxMap[bName];
        acc.totalAborx += rowAborxSum;
        acc.totalPax += rowPaxSum;
        acc.dates.add(rec.fecha);
      }
    });

    const dailyClosingRows = Object.values(dailyClosingMap).sort((a, b) =>
      b.fecha.localeCompare(a.fecha)
    );

    // Determinar último día con registro para cada base ABORX
    ABORX_BASES.forEach((b) => {
      const latestDay = dailyClosingRows.find(
        (d) => (d.byBaseAborx[b] || 0) > 0 || (d.byBasePax[b] || 0) > 0
      );
      if (latestDay) {
        baseAborxMap[b].latestDate = latestDay.fecha;
        baseAborxMap[b].latestAborx = latestDay.byBaseAborx[b] || 0;
        baseAborxMap[b].latestPax = latestDay.byBasePax[b] || 0;
      }
    });

    const aborxBaseSummaries = ABORX_BASES.map((b) => {
      const acc = baseAborxMap[b];
      const days = acc.dates.size;
      const avgAborxDay = days > 0 ? Math.round(acc.totalAborx / days) : 0;
      const avgPaxDay = days > 0 ? Math.round(acc.totalPax / days) : 0;
      const shareOfPaxPct = acc.totalPax > 0 ? Math.min(100, Math.round((acc.totalAborx / acc.totalPax) * 100)) : 0;
      return {
        base: b,
        color: BASE_ACCENT_COLORS[b] || '#3b82f6',
        totalAborx: acc.totalAborx,
        totalPax: acc.totalPax,
        daysCount: days,
        avgAborxDay,
        avgPaxDay,
        shareOfPaxPct,
        latestDate: acc.latestDate,
        latestAborx: acc.latestAborx,
        latestPax: acc.latestPax,
      };
    });

    const totalAborxFiltered = effectiveRecords.reduce((acc, rec) => {
      const dayName = getDayNameFromISO(rec.fecha);
      if (selectedDay !== 'TODOS' && selectedDay !== dayName) return acc;
      return (
        acc +
        rec.rows.reduce((s, r) => {
          if (!r || r.isGhost || parseTimeMinutes(r.horario) === null) return s;
          return s + (parseAborx(r) ?? 0);
        }, 0)
      );
    }, 0);

    // 2. Estructuras globales por día de la semana (para tarjetas de Lun-Dom y Heatmap)
    type HourBucket = {
      paxSum: number;
      corridas: number;
      corridasWithPax: number;
      capSum: number;
      frecSum: number;
      frecCount: number;
    };

    const makeEmptyBucket = (): HourBucket => ({
      paxSum: 0,
      corridas: 0,
      corridasWithPax: 0,
      capSum: 0,
      frecSum: 0,
      frecCount: 0,
    });

    const dayDatesMap: Record<string, Set<string>> = {};
    const dayTotals: Record<string, HourBucket> = {};
    const heatmapData: Record<string, Record<string, HourBucket>> = {};

    DAYS_ORDER.forEach((day) => {
      dayDatesMap[day] = new Set();
      dayTotals[day] = makeEmptyBucket();
      heatmapData[day] = {};
      HOURS_LIST.forEach((h) => {
        heatmapData[day][h] = makeEmptyBucket();
      });
    });

    // Estructuras filtradas también por `selectedDay` (para gráfica horaria, KPIs y turnos dinámicos de 15/20/30 min)
    const slotMeta = getSlotMeta(slotInterval);
    const activeDatesSet = new Set<string>();
    const hourlyBuckets: Record<string, HourBucket> = {};
    const slot20Buckets: Record<string, HourBucket> = {};
    const slot20DatePaxMap: Record<string, Record<string, number>> = {};

    HOURS_LIST.forEach((h) => {
      hourlyBuckets[h] = makeEmptyBucket();
      slotMeta.indices.forEach((sIdx) => {
        const key = `${h}__${sIdx}`;
        slot20Buckets[key] = makeEmptyBucket();
        slot20DatePaxMap[key] = {};
      });
    });

    let shiftMananaPax = 0; // 04:00 - 11:59
    let shiftTardePax = 0;  // 12:00 - 17:59
    let shiftNochePax = 0;  // 18:00 - 00:59

    effectiveRecords.forEach((rec) => {
      const dayName = getDayNameFromISO(rec.fecha);
      const validRows = rec.rows.filter((r) => r && !r.isGhost && parseTimeMinutes(r.horario) !== null);
      if (validRows.length === 0) return;

      dayDatesMap[dayName].add(rec.fecha);
      const matchesDayFilter = selectedDay === 'TODOS' || selectedDay === dayName;
      if (matchesDayFilter) {
        activeDatesSet.add(rec.fecha);
      }

      validRows.forEach((row) => {
        const parsedTime = parseTimeMinutes(row.horario);
        if (!parsedTime) return;

        const hourKey = `${String(parsedTime.h).padStart(2, '0')}:00`;
        const slotIdx = Math.floor(parsedTime.m / slotInterval);
        const slotKey = `${hourKey}__${slotIdx}`;

        const paxVal = parsePax(row);
        const paxNum = paxVal ?? 0;

        const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
        const capVal = (ecoClean && unidadesCapMap[ecoClean]) ? unidadesCapMap[ecoClean] : 19;

        const frecNum = parseInt(String(row.frec || '').replace(/[^0-9]/g, ''), 10);
        const validFrec = !isNaN(frecNum) && frecNum > 0 && frecNum <= 120 ? frecNum : null;

        // Acumular por Día (siempre para los 7 días y el Heatmap)
        const dTot = dayTotals[dayName];
        dTot.corridas += 1;
        dTot.paxSum += paxNum;
        if (paxVal !== null) {
          dTot.corridasWithPax += 1;
          dTot.capSum += capVal;
        }
        if (validFrec !== null) {
          dTot.frecSum += validFrec;
          dTot.frecCount += 1;
        }

        if (heatmapData[dayName][hourKey]) {
          const hm = heatmapData[dayName][hourKey];
          hm.corridas += 1;
          hm.paxSum += paxNum;
          if (paxVal !== null) {
            hm.corridasWithPax += 1;
            hm.capSum += capVal;
          }
          if (validFrec !== null) {
            hm.frecSum += validFrec;
            hm.frecCount += 1;
          }
        }

        // Acumular en vistas del filtro de día activo
        if (matchesDayFilter) {
          if (hourlyBuckets[hourKey]) {
            const hb = hourlyBuckets[hourKey];
            hb.corridas += 1;
            hb.paxSum += paxNum;
            if (paxVal !== null) {
              hb.corridasWithPax += 1;
              hb.capSum += capVal;
            }
            if (validFrec !== null) {
              hb.frecSum += validFrec;
              hb.frecCount += 1;
            }
          }

          if (slot20Buckets[slotKey]) {
            const sb = slot20Buckets[slotKey];
            sb.corridas += 1;
            sb.paxSum += paxNum;
            if (paxVal !== null) {
              sb.corridasWithPax += 1;
              sb.capSum += capVal;
            }
            if (validFrec !== null) {
              sb.frecSum += validFrec;
              sb.frecCount += 1;
            }
            slot20DatePaxMap[slotKey][rec.fecha] =
              (slot20DatePaxMap[slotKey][rec.fecha] || 0) + paxNum;
          }

          if (parsedTime.h >= 4 && parsedTime.h < 12) shiftMananaPax += paxNum;
          else if (parsedTime.h >= 12 && parsedTime.h < 18) shiftTardePax += paxNum;
          else shiftNochePax += paxNum;
        }
      });
    });

    const sampledDaysCount = Math.max(1, activeDatesSet.size);
    const hasAnyData = activeDatesSet.size > 0;

    // 3. Construir arreglo horario (promedios diarios reales por cada hora)
    const rawHourly = HOURS_LIST.map((h) => {
      const b = hourlyBuckets[h];
      const avgPax = hasAnyData ? Math.round(b.paxSum / sampledDaysCount) : 0;
      const avgCorridas = hasAnyData ? Number((b.corridas / sampledDaysCount).toFixed(1)) : 0;
      const paxPerUnit = b.corridasWithPax > 0 ? Math.round(b.paxSum / b.corridasWithPax) : 0;
      const avgFrec = b.frecCount > 0 ? Math.round(b.frecSum / b.frecCount) : 0;
      const occupancyPct = b.capSum > 0 ? Math.min(130, Math.round((b.paxSum / b.capSum) * 100)) : 0;

      return {
        hour: h,
        shortLabel: formatHourShort(h),
        rangeLabel: formatHourRange(h),
        avgPax,
        totalPax: b.paxSum,
        avgCorridas,
        totalCorridas: b.corridas,
        paxPerUnit,
        avgFrec,
        occupancyPct,
      };
    });

    const activeHours = rawHourly.filter((h) => h.totalCorridas > 0);
    const maxHourAvgPax = Math.max(...rawHourly.map((h) => h.avgPax), 1);
    const activeAvgPaxList = activeHours.filter((h) => h.avgPax > 0).map((h) => h.avgPax);
    const overallActiveMean =
      activeAvgPaxList.length > 0
        ? activeAvgPaxList.reduce((a, b) => a + b, 0) / activeAvgPaxList.length
        : 0;

    // Clasificar cada hora en PICO / NORMAL / MUERTA / SIN SERVICIO
    const hourlyAnalytics = rawHourly.map((h) => {
      let tier: 'pico' | 'normal' | 'muerta' | 'inactiva' = 'inactiva';
      let recommendation = 'Sin servicio registrado';

      if (h.totalCorridas === 0) {
        tier = 'inactiva';
      } else if (h.avgPax >= maxHourAvgPax * 0.72 && h.avgPax > 0) {
        tier = 'pico';
        recommendation =
          h.occupancyPct >= 90
            ? 'Reforzar con autobús / acortar frecuencia 2-4 min'
            : 'Mantener frecuencia cerrada (alta demanda)';
      } else if (h.avgPax <= Math.max(maxHourAvgPax * 0.35, overallActiveMean * 0.55)) {
        tier = 'muerta';
        recommendation =
          h.avgCorridas >= 2
            ? 'Espaciar salidas (+4 a +6 min) para ahorrar unidades'
            : 'Mantener guardia mínima (hora valle)';
      } else {
        tier = 'normal';
        recommendation = 'Operación equilibrada según rol estándar';
      }

      return { ...h, tier, recommendation };
    });

    const peakHours = hourlyAnalytics
      .filter((h) => h.tier === 'pico')
      .sort((a, b) => b.avgPax - a.avgPax);

    const deadHours = hourlyAnalytics
      .filter((h) => h.tier === 'muerta')
      .sort((a, b) => a.avgPax - b.avgPax);

    // 4. Turnos por cada hora (15 / 20 / 30 minutos) — Análisis para Unidades de 30 a 36 lugares
    type BusTier = 'lleno36' | 'lleno30' | 'parcial' | 'chica' | 'inactiva';
    type Slot20Metric = {
      key: string;
      hour: string;
      slotIdx: number;
      label: string;
      shortSlot: string;
      mark: string;
      avgPax: number;
      maxDayPax: number;
      avgCorridas: number;
      totalCorridas: number;
      paxPerUnit: number;
      occupancyPct: number;
      fillPct30: number;
      fillPct36: number;
      daysMet30: number;
      daysMet36: number;
      reliability30Pct: number;
      reliability36Pct: number;
      busesRecommended: number;
      busTier: BusTier;
      tierLabel: string;
    };

    const all20MinSlots: Slot20Metric[] = [];
    const hourly20MinRows = HOURS_LIST.map((h) => {
      const hourRow = hourlyAnalytics.find((x) => x.hour === h)!;
      const slots: Slot20Metric[] = slotMeta.indices.map((slotIdx) => {
        const key = `${h}__${slotIdx}`;
        const b = slot20Buckets[key];
        const avgPax = hasAnyData ? Math.round(b.paxSum / sampledDaysCount) : 0;
        const avgCorridas = hasAnyData ? Number((b.corridas / sampledDaysCount).toFixed(1)) : 0;
        const paxPerUnit = b.corridasWithPax > 0 ? Math.round(b.paxSum / b.corridasWithPax) : 0;
        const occupancyPct = b.capSum > 0 ? Math.min(130, Math.round((b.paxSum / b.capSum) * 100)) : 0;

        const dailyTotals = Object.values(slot20DatePaxMap[key] || {});
        const maxDayPax = dailyTotals.length > 0 ? Math.max(...dailyTotals) : 0;
        const daysMet30 = dailyTotals.filter((p) => p >= 30).length;
        const daysMet36 = dailyTotals.filter((p) => p >= 36).length;
        const reliability30Pct = hasAnyData ? Math.round((daysMet30 / sampledDaysCount) * 100) : 0;
        const reliability36Pct = hasAnyData ? Math.round((daysMet36 / sampledDaysCount) * 100) : 0;

        const fillPct30 = Math.round((avgPax / 30) * 100);
        const fillPct36 = Math.round((avgPax / 36) * 100);
        const busesRecommended = avgPax >= 66 ? Math.floor(avgPax / 33) : avgPax >= 30 ? 1 : 0;

        let busTier: BusTier = 'inactiva';
        let tierLabel = 'Sin servicio';
        if (b.corridas === 0) {
          busTier = 'inactiva';
          tierLabel = 'Sin servicio';
        } else if (avgPax >= 36) {
          busTier = 'lleno36';
          tierLabel = busesRecommended >= 2 ? `LLENA ${busesRecommended}× 36` : 'LLENA 36 LUG.';
        } else if (avgPax >= 30) {
          busTier = 'lleno30';
          tierLabel = 'LLENA 30-35';
        } else if (avgPax >= 22) {
          busTier = 'parcial';
          tierLabel = 'PARCIAL 22-29';
        } else {
          busTier = 'chica';
          tierLabel = 'SOLO CHICA';
        }

        const slotMetric: Slot20Metric = {
          key,
          hour: h,
          slotIdx,
          label: formatSlotRange(h, slotIdx, slotInterval),
          shortSlot: slotMeta.shortLabels[slotIdx],
          mark: slotMeta.marks[slotIdx],
          avgPax,
          maxDayPax,
          avgCorridas,
          totalCorridas: b.corridas,
          paxPerUnit,
          occupancyPct,
          fillPct30,
          fillPct36,
          daysMet30,
          daysMet36,
          reliability30Pct,
          reliability36Pct,
          busesRecommended,
          busTier,
          tierLabel,
        };
        all20MinSlots.push(slotMetric);
        return slotMetric;
      });

      const fullSlots = slots.filter((s) => s.busTier === 'lleno36' || s.busTier === 'lleno30');
      const partialSlots = slots.filter((s) => s.busTier === 'parcial');
      const totalBusesInHour = slots.reduce((acc, s) => acc + s.busesRecommended, 0);

      let dispatchPlan = 'Operar solo con unidades chicas (<22 pax/tramo)';
      if (hourRow.totalCorridas === 0) {
        dispatchPlan = 'Sin servicio registrado';
      } else if (slotInterval === 60) {
        if (fullSlots.length > 0) {
          dispatchPlan = `Meter ${totalBusesInHour} ${totalBusesInHour === 1 ? 'unidad' : 'unidades'} de 30-36 lug. en esta hora`;
        } else if (partialSlots.length > 0) {
          dispatchPlan = 'Posible 1 unidad de 30 lug. consolidando salidas (22-29 pax)';
        }
      } else if (fullSlots.length === slotMeta.count) {
        dispatchPlan = `Hora completa 30-36 lug. (${totalBusesInHour} salidas: ${slotMeta.marks.join(', ')})`;
      } else if (fullSlots.length > 0) {
        const marks = fullSlots.map((s) => s.mark).join(', ');
        dispatchPlan = `Meter ${totalBusesInHour} u. de 30-36 lug. en ${marks}`;
      } else if (partialSlots.length > 0) {
        const marks = partialSlots.map((s) => s.mark).join(', ');
        dispatchPlan = `Posible 30 lug. consolidando en ${marks} (22-29 pax)`;
      }

      return {
        hour: h,
        shortLabel: hourRow.shortLabel,
        rangeLabel: hourRow.rangeLabel,
        avgPaxHour: hourRow.avgPax,
        avgCorridasHour: hourRow.avgCorridas,
        totalCorridas: hourRow.totalCorridas,
        tier: hourRow.tier,
        slots,
        hasOptimalSlot: fullSlots.length > 0,
        hasPartialSlot: partialSlots.length > 0,
        totalBusesInHour,
        dispatchPlan,
      };
    });

    const active20MinSlots = all20MinSlots.filter((s) => s.totalCorridas > 0);
    const slotsLleno36 = active20MinSlots.filter((s) => s.busTier === 'lleno36');
    const slotsLleno30 = active20MinSlots.filter((s) => s.busTier === 'lleno30');
    const slotsParcial = active20MinSlots.filter((s) => s.busTier === 'parcial');
    const optimal20MinSlots = active20MinSlots.filter(
      (s) => s.busTier === 'lleno36' || s.busTier === 'lleno30'
    );
    const totalBuses30_36PerDay = optimal20MinSlots.reduce((acc, s) => acc + s.busesRecommended, 0);

    const top20MinPeak = [...active20MinSlots]
      .filter((x) => x.avgPax > 0)
      .sort((a, b) => b.avgPax - a.avgPax)
      .slice(0, 6);

    const top20MinDead = [...active20MinSlots]
      .sort((a, b) => a.avgPax - b.avgPax)
      .slice(0, 6);

    const bus30_36Metrics = {
      countLleno36: slotsLleno36.length,
      countLleno30: slotsLleno30.length,
      countParcial: slotsParcial.length,
      totalOptimalSlots: optimal20MinSlots.length,
      totalBuses30_36PerDay,
    };

    // 5. Resumen por cada Día de la Semana (Lun - Dom) con su propia Hora Pico y Hora Muerta
    const dailySummaries = DAYS_ORDER.map((day) => {
      const countDays = dayDatesMap[day].size;
      const denom = Math.max(1, countDays);
      const tot = dayTotals[day];
      const avgPaxDay = countDays > 0 ? Math.round(tot.paxSum / denom) : 0;
      const avgCorridasDay = countDays > 0 ? Math.round(tot.corridas / denom) : 0;
      const paxPerUnit = tot.corridasWithPax > 0 ? Math.round(tot.paxSum / tot.corridasWithPax) : 0;
      const avgFrec = tot.frecCount > 0 ? Math.round(tot.frecSum / tot.frecCount) : 0;
      const occupancyPct = tot.capSum > 0 ? Math.min(130, Math.round((tot.paxSum / tot.capSum) * 100)) : 0;

      // Encontrar hora pico y hora muerta específicas de este día
      const dayHours = HOURS_LIST.map((h) => ({
        hour: h,
        shortLabel: formatHourShort(h),
        avgPax: countDays > 0 ? Math.round(heatmapData[day][h].paxSum / denom) : 0,
        corridas: heatmapData[day][h].corridas,
      }));
      const activeDayHours = dayHours.filter((h) => h.corridas > 0);
      const peakH = [...activeDayHours].sort((a, b) => b.avgPax - a.avgPax)[0] || null;
      const deadH = [...activeDayHours].sort((a, b) => a.avgPax - b.avgPax)[0] || null;

      return {
        day,
        shortDay: SHORT_DAYS[day],
        color: DAY_COLORS[day],
        sampledDays: countDays,
        avgPaxDay,
        avgCorridasDay,
        paxPerUnit,
        avgFrec,
        occupancyPct,
        peakHour: peakH,
        deadHour: deadH,
      };
    });

    const strongestDay = [...dailySummaries].sort((a, b) => b.avgPaxDay - a.avgPaxDay)[0] || null;
    const slowestDay =
      [...dailySummaries].filter((d) => d.sampledDays > 0).sort((a, b) => a.avgPaxDay - b.avgPaxDay)[0] || null;

    // 6. Heatmap matriz (7 días × horas con promedios diarios reales)
    let heatmapMax = 1;
    const heatmapMatrix = DAYS_ORDER.map((day) => {
      const countDays = Math.max(1, dayDatesMap[day].size);
      const cells = HOURS_LIST.map((h) => {
        const b = heatmapData[day][h];
        const avgPax = dayDatesMap[day].size > 0 ? Math.round(b.paxSum / countDays) : 0;
        const avgCorridas = dayDatesMap[day].size > 0 ? Number((b.corridas / countDays).toFixed(1)) : 0;
        if (avgPax > heatmapMax) heatmapMax = avgPax;
        return { hour: h, avgPax, avgCorridas, hasData: b.corridas > 0 };
      });
      return { day, shortDay: SHORT_DAYS[day], sampledDays: dayDatesMap[day].size, cells };
    });

    // 7. KPIs Globales del filtro activo
    const totalPaxFiltered = hourlyAnalytics.reduce((acc, h) => acc + h.totalPax, 0);
    const totalCorridasFiltered = hourlyAnalytics.reduce((acc, h) => acc + h.totalCorridas, 0);
    const avgPaxPerDay = hasAnyData ? Math.round(totalPaxFiltered / sampledDaysCount) : 0;
    const avgCorridasPerDay = hasAnyData ? Math.round(totalCorridasFiltered / sampledDaysCount) : 0;

    let totalCapFiltered = 0;
    let totalWithPaxFiltered = 0;
    let totalFrecSum = 0;
    let totalFrecCount = 0;
    HOURS_LIST.forEach((h) => {
      totalCapFiltered += hourlyBuckets[h].capSum;
      totalWithPaxFiltered += hourlyBuckets[h].corridasWithPax;
      totalFrecSum += hourlyBuckets[h].frecSum;
      totalFrecCount += hourlyBuckets[h].frecCount;
    });

    const avgPaxPerUnit = totalWithPaxFiltered > 0 ? Math.round(totalPaxFiltered / totalWithPaxFiltered) : 0;
    const avgOccupancyPct = totalCapFiltered > 0 ? Math.min(130, Math.round((totalPaxFiltered / totalCapFiltered) * 100)) : 0;
    const avgFrecMin = totalFrecCount > 0 ? Math.round(totalFrecSum / totalFrecCount) : 0;

    const peakFrecList = peakHours.filter((h) => h.avgFrec > 0);
    const peakAvgFrec =
      peakFrecList.length > 0
        ? Math.round(peakFrecList.reduce((a, b) => a + b.avgFrec, 0) / peakFrecList.length)
        : avgFrecMin;

    const deadFrecList = deadHours.filter((h) => h.avgFrec > 0);
    const deadAvgFrec =
      deadFrecList.length > 0
        ? Math.round(deadFrecList.reduce((a, b) => a + b.avgFrec, 0) / deadFrecList.length)
        : avgFrecMin;

    const totalShiftPax = Math.max(1, shiftMananaPax + shiftTardePax + shiftNochePax);
    const shiftBreakdown = {
      manana: {
        avgPax: hasAnyData ? Math.round(shiftMananaPax / sampledDaysCount) : 0,
        pct: Math.round((shiftMananaPax / totalShiftPax) * 100),
      },
      tarde: {
        avgPax: hasAnyData ? Math.round(shiftTardePax / sampledDaysCount) : 0,
        pct: Math.round((shiftTardePax / totalShiftPax) * 100),
      },
      noche: {
        avgPax: hasAnyData ? Math.round(shiftNochePax / sampledDaysCount) : 0,
        pct: Math.round((shiftNochePax / totalShiftPax) * 100),
      },
    };

    const avgAborxPerDay = hasAnyData ? Math.round(totalAborxFiltered / sampledDaysCount) : 0;

    return {
      hasAnyData,
      sampledDaysCount: activeDatesSet.size,
      tablesAnalyzed: effectiveRecords.length,
      totalPaxFiltered,
      totalAborxFiltered,
      avgAborxPerDay,
      totalCorridasFiltered,
      avgPaxPerDay,
      avgCorridasPerDay,
      avgPaxPerUnit,
      avgOccupancyPct,
      avgFrecMin,
      peakAvgFrec,
      deadAvgFrec,
      maxHourAvgPax,
      hourlyAnalytics,
      slotMeta,
      hourly20MinRows,
      optimal20MinSlots,
      bus30_36Metrics,
      peakHours,
      deadHours,
      top20MinPeak,
      top20MinDead,
      dailySummaries,
      strongestDay,
      slowestDay,
      heatmapMatrix,
      heatmapMax,
      shiftBreakdown,
      monthlySummaries,
      maxMonthTotalPax,
      maxMonthAvgPax,
      strongestMonthTotal,
      strongestMonthAvg,
      aborxBaseSummaries,
      dailyClosingRows,
    };
  }, [allRecords, unidadesCapMap, dataSource, selectedBase, selectedDay, fechaInicio, fechaFin, slotInterval]);

  const topPeakLabel =
    logistics.peakHours.length > 0
      ? logistics.peakHours
          .slice(0, 2)
          .map((h) => h.shortLabel)
          .join(' y ')
      : 'Sin datos';

  const topDeadLabel =
    logistics.deadHours.length > 0
      ? logistics.deadHours
          .slice(0, 2)
          .map((h) => h.shortLabel)
          .join(' y ')
      : 'Sin datos';

  const intervalLabel = slotInterval === 60 ? '1 hora' : `${slotInterval} min`;
  const intervalShort = slotInterval === 60 ? '1h' : `${slotInterval}m`;

  const renderMonthlyAndAborxPanels = (showFullDailyTable = false) => {
    const activeStrongestMonth =
      monthlyMetric === 'total' ? logistics.strongestMonthTotal : logistics.strongestMonthAvg;
    const maxMonthBar =
      monthlyMetric === 'total' ? logistics.maxMonthTotalPax : logistics.maxMonthAvgPax;
    const dailyRowsToShow = showFullDailyTable
      ? logistics.dailyClosingRows
      : logistics.dailyClosingRows.slice(0, 10);

    return (
      <div className="simple-insights-stack">
        {/* PANEL 1: CIERRE DIARIO DE ABORX POR BASE */}
        <div className="chart-panel">
          <div className="chart-header" style={{ marginBottom: '1rem' }}>
            <div>
              <h3>
                <UserPlus size={19} color="#a855f7" />
                ABORX al Final del Día por Base
              </h3>
              <p>
                Pasajeros que abordan en cada parada intermedia (<strong>Jardines</strong>, <strong>Lagos 2</strong> y <strong>Puente Mexiquense</strong>).
              </p>
            </div>
            {!showFullDailyTable && logistics.dailyClosingRows.length > 10 && (
              <button
                className="stats-time-btn active"
                onClick={() => setViewMode('mesesAborx')}
              >
                Ver todos los días ({logistics.dailyClosingRows.length})
              </button>
            )}
          </div>

          <div className="aborx-bases-grid">
            {logistics.aborxBaseSummaries.map((b) => (
              <div
                key={b.base}
                className={`aborx-base-card ${matchesSelectedBase(selectedBase, b.base) && selectedBase !== 'TODAS' ? 'active' : ''}`}
                style={{ borderTopColor: b.color }}
                onClick={() =>
                  setSelectedBase(
                    selectedBase.toLowerCase() === b.base.toLowerCase()
                      ? 'TODAS'
                      : b.base.toUpperCase()
                  )
                }
                title={`Filtrar estadísticas por ${b.base}`}
              >
                <div className="aborx-base-head">
                  <span className="aborx-base-name" style={{ color: b.color }}>
                    {b.base}
                  </span>
                  <span className="aborx-base-days">
                    {b.daysCount} {b.daysCount === 1 ? 'día' : 'días'}
                  </span>
                </div>

                <div className="aborx-base-main">
                  {b.avgAborxDay.toLocaleString()}
                  <span>aborx/día prom.</span>
                </div>

                <div className="aborx-base-metrics">
                  <div>
                    <small>Último cierre{b.latestDate ? ` (${formatDateShortES(b.latestDate)})` : ''}</small>
                    <strong>{b.latestDate ? `${b.latestAborx.toLocaleString()} aborx` : '--'}</strong>
                  </div>
                  <div>
                    <small>Total periodo</small>
                    <strong>{b.totalAborx.toLocaleString()}</strong>
                  </div>
                  <div>
                    <small>% sobre PAX</small>
                    <strong>{b.shareOfPaxPct}%</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="heatmap-scroll" style={{ marginTop: '1rem' }}>
            <table className="logistics-detail-table aborx-daily-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>Fecha</th>
                  <th>Día</th>
                  <th style={{ color: '#a855f7' }}>Jardines (ABORX)</th>
                  <th style={{ color: '#3b82f6' }}>Lagos 2 (ABORX)</th>
                  <th style={{ color: '#f43f5e' }}>Puente Mex. (ABORX)</th>
                  <th>Total ABORX Día</th>
                  <th>Total PAX Día</th>
                </tr>
              </thead>
              <tbody>
                {dailyRowsToShow.map((row) => (
                  <tr key={row.fecha}>
                    <td style={{ textAlign: 'left', fontWeight: 700 }}>{formatDateShortES(row.fecha)}</td>
                    <td>{SHORT_DAYS[row.dayName] || row.dayName}</td>
                    <td>
                      <strong style={{ color: (row.byBaseAborx['Jardines'] || 0) > 0 ? '#c084fc' : 'var(--text-muted)' }}>
                        {(row.byBaseAborx['Jardines'] || 0).toLocaleString()}
                      </strong>
                    </td>
                    <td>
                      <strong style={{ color: (row.byBaseAborx['Lagos 2'] || 0) > 0 ? '#60a5fa' : 'var(--text-muted)' }}>
                        {(row.byBaseAborx['Lagos 2'] || 0).toLocaleString()}
                      </strong>
                    </td>
                    <td>
                      <strong style={{ color: (row.byBaseAborx['Puente Mexiquense'] || 0) > 0 ? '#fb7185' : 'var(--text-muted)' }}>
                        {(row.byBaseAborx['Puente Mexiquense'] || 0).toLocaleString()}
                      </strong>
                    </td>
                    <td>
                      <span className="aborx-total-pill">{row.totalAborx.toLocaleString()}</span>
                    </td>
                    <td>
                      <strong>{row.totalPax.toLocaleString()}</strong> pax
                    </td>
                  </tr>
                ))}
                {dailyRowsToShow.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ padding: '1.5rem', color: 'var(--text-muted)' }}>
                      Sin cierres diarios registrados en el rango de fechas actual.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* PANEL 2: ¿EN QUÉ MESES HAY MÁS PASAJE? */}
        <div className="chart-panel">
          <div className="chart-header" style={{ marginBottom: '1rem' }}>
            <div>
              <h3>
                <Award size={19} color="#10b981" />
                Pasaje por Mes — ¿En qué meses hay más pasaje? ({selectedBase})
              </h3>
              <p>
                Comparativo histórico de todos los meses registrados.
                {activeStrongestMonth && (
                  <>
                    {' '}Mes más fuerte:{' '}
                    <strong style={{ color: '#10b981' }}>
                      {activeStrongestMonth.label} (
                      {monthlyMetric === 'total'
                        ? `${activeStrongestMonth.totalPax.toLocaleString()} pax`
                        : `${activeStrongestMonth.avgPaxDay.toLocaleString()} pax/día`}
                      )
                    </strong>
                    .
                  </>
                )}
              </p>
            </div>

            <div className="stats-time-pills">
              <button
                className={`stats-time-btn ${monthlyMetric === 'total' ? 'active' : ''}`}
                onClick={() => setMonthlyMetric('total')}
              >
                Total del Mes
              </button>
              <button
                className={`stats-time-btn ${monthlyMetric === 'promedio' ? 'active' : ''}`}
                onClick={() => setMonthlyMetric('promedio')}
              >
                Promedio / Día
              </button>
            </div>
          </div>

          {logistics.monthlySummaries.length === 0 ? (
            <div className="empty-state-box">Aún no hay registros históricos suficientes para comparar meses.</div>
          ) : (
            <div className="monthly-bars-grid">
              {logistics.monthlySummaries.map((m) => {
                const value = monthlyMetric === 'total' ? m.totalPax : m.avgPaxDay;
                const pct = Math.max(8, Math.round((value / maxMonthBar) * 100));
                const isBest = activeStrongestMonth?.ym === m.ym && value > 0;
                return (
                  <div key={m.ym} className={`monthly-row ${isBest ? 'is-best' : ''}`}>
                    <div className="monthly-row-label">
                      <strong>{m.label}</strong>
                      <small>{m.daysCount} días</small>
                    </div>
                    <div className="monthly-bar-track">
                      <div
                        className={`monthly-bar-fill ${isBest ? 'best' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="monthly-row-values">
                      <strong>
                        {value.toLocaleString()} {monthlyMetric === 'total' ? 'pax' : 'pax/día'}
                      </strong>
                      <small>
                        {monthlyMetric === 'total'
                          ? `${m.avgPaxDay.toLocaleString()} pax/día`
                          : `Total ${m.totalPax.toLocaleString()} pax`}
                        {m.totalAborx > 0 ? ` · ${m.totalAborx.toLocaleString()} aborx` : ''}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderSlot20Matrix = (compact = false) => {
    const filteredRows = logistics.hourly20MinRows.filter((row) => {
      if (row.totalCorridas === 0) return false;
      if (slot20Filter === 'optimos30') return row.hasOptimalSlot;
      if (slot20Filter === 'parciales22') return row.hasOptimalSlot || row.hasPartialSlot;
      return true;
    });

    const colMinWidth =
      slotInterval === 15 ? 162 : slotInterval === 20 ? 185 : slotInterval === 30 ? 240 : 320;

    return (
      <div className="chart-panel" style={{ marginTop: compact ? '1.5rem' : 0 }}>
        <div className="chart-header" style={{ marginBottom: '1rem' }}>
          <div>
            <h3>
              <Bus size={20} color="#a855f7" />
              Lapsos de {intervalLabel} por Hora — Puntos para Unidades de 30 a 36 Lugares ({selectedDay === 'TODOS' ? 'Todos los Días' : selectedDay} · {selectedBase})
            </h3>
            <p>
              {slotInterval === 60 ? (
                <>
                  Evaluación por <strong>hora completa (60 min)</strong> para estimar cuántas unidades de 30–36 lugares se llenan en cada hora operativa.
                </>
              ) : (
                <>
                  Cada hora se divide en <strong>{logistics.slotMeta.count} bloques de {slotInterval} min</strong> (
                  {logistics.slotMeta.shortLabels.map((lbl, idx) => (
                    <span key={lbl}>
                      <code>{lbl}</code>
                      {idx < logistics.slotMeta.shortLabels.length - 1 ? ', ' : ''}
                    </span>
                  ))}
                  ) para ubicar con precisión dónde se llena una unidad de 30–36 lugares.
                </>
              )}
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <div className="stats-time-pills" title="Tamaño de cada lapso por hora">
              {([15, 20, 30, 60] as const).map((mins) => (
                <button
                  key={mins}
                  onClick={() => setSlotInterval(mins)}
                  className={`stats-time-btn ${slotInterval === mins ? 'active' : ''}`}
                >
                  {mins === 60 ? '1 hora' : `${mins} min`}
                </button>
              ))}
            </div>
            <div className="stats-time-pills">
              <button
                onClick={() => setSlot20Filter('todos')}
                className={`stats-time-btn ${slot20Filter === 'todos' ? 'active' : ''}`}
              >
                Todas las horas
              </button>
              <button
                onClick={() => setSlot20Filter('optimos30')}
                className={`stats-time-btn ${slot20Filter === 'optimos30' ? 'active' : ''}`}
              >
                Solo ≥30 pax
              </button>
              <button
                onClick={() => setSlot20Filter('parciales22')}
                className={`stats-time-btn ${slot20Filter === 'parciales22' ? 'active' : ''}`}
              >
                Incluir 22-29
              </button>
            </div>
          </div>
        </div>

        {selectedBase === 'TODAS' && (
          <div className="bus-tip-banner">
            <AlertTriangle size={16} color="#f59e0b" />
            <span>
              Estás viendo <strong>TODAS LAS BASES sumadas</strong>. Selecciona una base específica arriba (<strong>Nuevos Paseos</strong>, <strong>Jardines</strong>, <strong>Lagos 2</strong>, <strong>Puente Mexiquense</strong> o <strong>Indios Verdes</strong>) para medir con precisión si se llena una unidad de 30–36 lugares saliendo de una sola terminal.
            </span>
          </div>
        )}

        <div className="bus-legend-row">
          <div className="legend-item">
            <div className="legend-dot" style={{ background: '#10b981' }} />
            <span><strong>Llena 36 lug.</strong> (≥36 pax prom/{intervalShort})</span>
          </div>
          <div className="legend-item">
            <div className="legend-dot" style={{ background: '#06b6d4' }} />
            <span><strong>Llena 30-35 lug.</strong> (30–35 pax)</span>
          </div>
          <div className="legend-item">
            <div className="legend-dot" style={{ background: '#3b82f6' }} />
            <span><strong>Parcial 22-29</strong> (73%–97% de 30 lug.)</span>
          </div>
          <div className="legend-item">
            <div className="legend-dot" style={{ background: '#f59e0b' }} />
            <span><strong>Solo chica</strong> (&lt;22 pax)</span>
          </div>
        </div>

        <div className="heatmap-scroll">
          <table className="slot20-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left', minWidth: 96 }}>Hora</th>
                {logistics.slotMeta.shortLabels.map((lbl, idx) => (
                  <th key={lbl} style={{ minWidth: colMinWidth }}>
                    {slotInterval === 60 ? 'Lapso completo (1 hora)' : `Turno ${idx + 1} (${lbl})`}
                  </th>
                ))}
                <th style={{ textAlign: 'left', minWidth: 205 }}>Decisión Unidad 30–36</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr key={row.hour}>
                  <td className="slot20-hour-col">
                    <div className="slot20-hour-main">{row.shortLabel}</div>
                    <div className="slot20-hour-sub">{row.avgPaxHour} pax/h</div>
                  </td>
                  {row.slots.map((slot) => {
                    const barPct = Math.min(100, Math.round((slot.avgPax / 36) * 100));
                    return (
                      <td key={slot.key} className="slot20-td">
                        <div className={`slot20-card tier-${slot.busTier}`}>
                          <div className="slot20-card-top">
                            <span className="slot20-time">{slot.label}</span>
                            <span className={`slot20-pill pill-${slot.busTier}`}>{slot.tierLabel}</span>
                          </div>
                          {slot.busTier === 'inactiva' ? (
                            <div className="slot20-empty">Sin salidas</div>
                          ) : (
                            <>
                              <div className="slot20-pax-row">
                                <span className="slot20-pax-num">
                                  {slot.avgPax} <small>pax</small>
                                </span>
                                <span className="slot20-fill-pct">
                                  {slot.fillPct30}% de 30 · {slot.fillPct36}% de 36
                                </span>
                              </div>
                              <div className="slot20-bar-track">
                                <div className="slot20-bar-mark30" title="Meta 30 lugares (83%)" />
                                <div
                                  className={`slot20-bar-fill fill-${slot.busTier}`}
                                  style={{ width: `${barPct}%` }}
                                />
                              </div>
                              <div className="slot20-meta">
                                <span>{slot.avgCorridas} sal/{intervalShort} · máx {slot.maxDayPax}</span>
                                <span
                                  className="slot20-rel"
                                  title={`En ${slot.daysMet30} de ${logistics.sampledDaysCount} días superó 30 pax (${slot.daysMet36} días superó 36 pax)`}
                                >
                                  ≥30: <strong>{slot.reliability30Pct}%</strong> días
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="slot20-plan-col">
                    <div className={`slot20-plan-text ${row.hasOptimalSlot ? 'optimal' : ''}`}>
                      {row.hasOptimalSlot && <CheckCircle2 size={14} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />}
                      <span>{row.dispatchPlan}</span>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={logistics.slotMeta.count + 2} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No hay lapsos de {intervalLabel} que cumplan este filtro en el periodo seleccionado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="stats-container animate-fade-in">
      {/* CABECERA Y FILTROS OPERATIVOS */}
      <div className="stats-header">
        <div className="stats-title-group">
          <div className="stats-icon-badge">
            <Activity size={24} />
          </div>
          <div>
            <h1 className="page-title title-gradient" style={{ margin: 0 }}>
              Centro Logístico de Estadísticas
            </h1>
            <p className="page-subtitle" style={{ margin: 0, marginTop: '4px' }}>
              Promedios reales por día, horas pico, horas muertas y ventanas exactas de mayor afluencia ({logistics.sampledDaysCount} días · {logistics.tablesAnalyzed} hojas analizadas)
            </p>
          </div>
        </div>

        <div className="stats-controls">
          <div className="stats-select-box" style={{ borderColor: 'var(--primary)' }}>
            <MapPin size={15} color="var(--primary)" />
            <span>Base:</span>
            <select value={selectedBase} onChange={(e) => setSelectedBase(e.target.value)}>
              <option value="TODAS">TODAS LAS BASES</option>
              <option value="NUEVOS PASEOS">NUEVOS PASEOS</option>
              <option value="JARDINES">JARDINES</option>
              <option value="LAGOS 2">LAGOS 2</option>
              <option value="PUENTE MEXIQUENSE">PUENTE MEXIQUENSE</option>
              <option value="INDIOS VERDES">INDIOS VERDES</option>
            </select>
          </div>

          <div className="stats-select-box">
            <Database size={15} color="var(--primary)" />
            <span>Fuente:</span>
            <select
              value={dataSource}
              onChange={(e) => setDataSource(e.target.value as 'AMBAS' | 'TREAL' | 'OTP')}
            >
              <option value="AMBAS">Inteligente (T.REAL + OTP)</option>
              <option value="TREAL">Solo T.REAL (Checadas)</option>
              <option value="OTP">Solo Proyección OTP</option>
            </select>
          </div>

          <div className="stats-time-pills">
            <button
              className={`stats-time-btn ${datePreset === '7d' ? 'active' : ''}`}
              onClick={() => applyDatePreset('7d')}
            >
              7 días
            </button>
            <button
              className={`stats-time-btn ${datePreset === '30d' ? 'active' : ''}`}
              onClick={() => applyDatePreset('30d')}
            >
              30 días
            </button>
            <button
              className={`stats-time-btn ${datePreset === 'all' ? 'active' : ''}`}
              onClick={() => applyDatePreset('all')}
            >
              Histórico
            </button>
          </div>

          <div className="stats-select-box" style={{ gap: '6px', padding: '6px 10px' }}>
            <Calendar size={15} color="var(--primary)" />
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => {
                setDatePreset('custom');
                setFechaInicio(e.target.value);
              }}
              className="stats-date-input"
            />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>→</span>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => {
                setDatePreset('custom');
                setFechaFin(e.target.value);
              }}
              className="stats-date-input"
            />
          </div>

          <div className="stats-select-box" style={{ borderColor: 'rgba(168, 85, 247, 0.55)' }}>
            <Clock size={15} color="#a855f7" />
            <span>Lapsos:</span>
            <select
              value={slotInterval}
              onChange={(e) => setSlotInterval(Number(e.target.value) as SlotInterval)}
              style={{ color: '#c084fc' }}
            >
              <option value={15}>Cada 15 min (4/h)</option>
              <option value={20}>Cada 20 min (3/h)</option>
              <option value={30}>Cada 30 min (2/h)</option>
              <option value={60}>Lapsos de 1 hora (1/h)</option>
            </select>
          </div>

          <button
            onClick={fetchAllLogisticsData}
            className="stats-select-box"
            style={{ cursor: 'pointer', padding: '8px 12px' }}
            title="Actualizar datos desde Supabase"
          >
            <RefreshCw size={16} color="var(--primary)" className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* BARRA RÁPIDA DE DÍA DE LA SEMANA + SUB-VISTAS */}
      <div className="logistics-subbar">
        <div className="day-filter-bar">
          <button
            className={`day-chip ${selectedDay === 'TODOS' ? 'active' : ''}`}
            onClick={() => setSelectedDay('TODOS')}
          >
            Todos los Días
          </button>
          {DAYS_ORDER.map((day) => {
            const summary = logistics.dailySummaries.find((d) => d.day === day);
            return (
              <button
                key={day}
                className={`day-chip ${selectedDay === day ? 'active' : ''}`}
                onClick={() => setSelectedDay(day)}
                style={
                  selectedDay === day
                    ? { background: DAY_COLORS[day], borderColor: DAY_COLORS[day], color: '#fff' }
                    : undefined
                }
              >
                <span>{SHORT_DAYS[day]}</span>
                {summary && summary.sampledDays > 0 && (
                  <small style={{ opacity: 0.85 }}>({summary.avgPaxDay})</small>
                )}
              </button>
            );
          })}
        </div>

        <div className="stats-time-pills">
          <button
            onClick={() => setViewMode('resumen')}
            className={`stats-time-btn ${viewMode === 'resumen' ? 'active' : ''}`}
          >
            <BarChart3 size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
            Resumen
          </button>
          <button
            onClick={() => setViewMode('mesesAborx')}
            className={`stats-time-btn ${viewMode === 'mesesAborx' ? 'active' : ''}`}
          >
            <Award size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
            Meses y ABORX
          </button>
          <button
            onClick={() => setViewMode('turnos20')}
            className={`stats-time-btn ${viewMode === 'turnos20' ? 'active' : ''}`}
          >
            <Bus size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
            Lapsos {intervalShort} (30-36)
          </button>
          <button
            onClick={() => setViewMode('heatmap')}
            className={`stats-time-btn ${viewMode === 'heatmap' ? 'active' : ''}`}
          >
            <Grid size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
            Día × Hora
          </button>
          <button
            onClick={() => setViewMode('tabla')}
            className={`stats-time-btn ${viewMode === 'tabla' ? 'active' : ''}`}
          >
            <TableIcon size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
            Tabla
          </button>
        </div>
      </div>

      {/* KPIs LOGÍSTICOS CONCRETOS */}
      <div className="stats-kpi-grid">
        <div className="stats-kpi-card">
          <div className="kpi-header">
            <div>
              <div className="kpi-label">
                Pasaje Promedio / Día ({selectedDay === 'TODOS' ? 'General' : selectedDay})
              </div>
              <div className="kpi-value">
                {logistics.avgPaxPerDay.toLocaleString()}
                <span className="kpi-unit">pax/día</span>
              </div>
            </div>
            <div className="kpi-icon-box">
              <Users size={22} />
            </div>
          </div>
          <div className="kpi-footer">
            <span>
              <strong>{logistics.avgCorridasPerDay}</strong> salidas prom/día · Acumulado:{' '}
              <strong>{logistics.totalPaxFiltered.toLocaleString()}</strong> pax
              {logistics.totalAborxFiltered > 0 && (
                <> · ABORX: <strong style={{ color: '#c084fc' }}>{logistics.avgAborxPerDay}/día</strong></>
              )}
            </span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="kpi-header">
            <div>
              <div className="kpi-label">Promedio por Unidad y Ocupación</div>
              <div className="kpi-value" style={{ color: '#06b6d4' }}>
                {logistics.avgPaxPerUnit}
                <span className="kpi-unit">pax/unidad</span>
              </div>
            </div>
            <div className="kpi-icon-box">
              <Gauge size={22} />
            </div>
          </div>
          <div className="kpi-footer">
            <span>
              Ocupación media real: <strong style={{ color: '#10b981' }}>{logistics.avgOccupancyPct}%</strong> de la capacidad de flota
            </span>
          </div>
        </div>

        <div
          className="stats-kpi-card kpi-card-bus"
          onClick={() => setViewMode('turnos20')}
          style={{ cursor: 'pointer' }}
          title={`Abrir planeador de lapsos de ${intervalLabel} para unidades de 30 a 36 lugares`}
        >
          <div className="kpi-header">
            <div>
              <div className="kpi-label">Puntos {intervalLabel} · Bus 30–36 lug.</div>
              <div className="kpi-value" style={{ color: '#a855f7' }}>
                {logistics.bus30_36Metrics.totalOptimalSlots}
                <span className="kpi-unit" style={{ color: '#c084fc' }}>tramos/día</span>
              </div>
            </div>
            <div className="kpi-icon-box" style={{ color: '#a855f7', background: 'rgba(168,85,247,0.14)' }}>
              <Bus size={22} />
            </div>
          </div>
          <div className="kpi-footer">
            <span>
              <strong style={{ color: '#10b981' }}>{logistics.bus30_36Metrics.countLleno36}</strong> llenan 36 ·{' '}
              <strong style={{ color: '#06b6d4' }}>{logistics.bus30_36Metrics.countLleno30}</strong> llenan 30-35 ·{' '}
              <strong>{logistics.bus30_36Metrics.totalBuses30_36PerDay}</strong> salidas/día
            </span>
          </div>
        </div>

        <div className="stats-kpi-card kpi-card-peak">
          <div className="kpi-header">
            <div>
              <div className="kpi-label">Horas Pico (Más Gente)</div>
              <div className="kpi-value" style={{ fontSize: '1.55rem', color: '#10b981' }}>
                {topPeakLabel}
              </div>
            </div>
            <div className="kpi-icon-box" style={{ color: '#10b981', background: 'rgba(16,185,129,0.14)' }}>
              <Flame size={22} />
            </div>
          </div>
          <div className="kpi-footer">
            {logistics.peakHours[0] ? (
              <span>
                Máximo: <strong>{logistics.peakHours[0].avgPax} pax/h</strong> ({logistics.peakHours[0].avgCorridas} salidas/h · frec. {logistics.peakAvgFrec}m)
              </span>
            ) : (
              <span>Sin afluencia registrada en el periodo</span>
            )}
          </div>
        </div>

        <div className="stats-kpi-card kpi-card-dead">
          <div className="kpi-header">
            <div>
              <div className="kpi-label">Horas Muertas (Menor Demanda)</div>
              <div className="kpi-value" style={{ fontSize: '1.55rem', color: '#f59e0b' }}>
                {topDeadLabel}
              </div>
            </div>
            <div className="kpi-icon-box" style={{ color: '#f59e0b', background: 'rgba(245,158,11,0.14)' }}>
              <Moon size={22} />
            </div>
          </div>
          <div className="kpi-footer">
            {logistics.deadHours[0] ? (
              <span>
                Mínimo activo: <strong>{logistics.deadHours[0].avgPax} pax/h</strong> ({logistics.deadHours[0].avgCorridas} salidas/h · frec. {logistics.deadAvgFrec}m)
              </span>
            ) : (
              <span>Sin horas valle detectadas</span>
            )}
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="kpi-header">
            <div>
              <div className="kpi-label">Reparto por Turno del Día</div>
              <div className="shift-mini-bars">
                <div className="shift-pill">
                  <Sun size={13} color="#f59e0b" />
                  <span>AM</span>
                  <strong>{logistics.shiftBreakdown.manana.pct}%</strong>
                </div>
                <div className="shift-pill">
                  <Sunset size={13} color="#f97316" />
                  <span>PM</span>
                  <strong>{logistics.shiftBreakdown.tarde.pct}%</strong>
                </div>
                <div className="shift-pill">
                  <Moon size={13} color="#818cf8" />
                  <span>Noc</span>
                  <strong>{logistics.shiftBreakdown.noche.pct}%</strong>
                </div>
              </div>
            </div>
            <div className="kpi-icon-box">
              <Clock size={22} />
            </div>
          </div>
          <div className="kpi-footer">
            <span>
              Frecuencia media global: <strong>{logistics.avgFrecMin || '--'} min</strong> entre salidas
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          VISTA 1: RESUMEN (MESES + ABORX DIARIO + DÍAS + CURVA HORARIA + LAPSOS)
         ===================================================================== */}
      {viewMode === 'resumen' && (
        <>
          {renderMonthlyAndAborxPanels(false)}

          {/* TARJETAS COMPARATIVAS POR DÍA DE LA SEMANA (CLICABLES) */}
          <div className="chart-panel">
            <div className="chart-header" style={{ marginBottom: '1.1rem' }}>
              <div>
                <h3>
                  <Calendar size={19} color="var(--primary)" />
                  Comportamiento Logístico por Día de la Semana ({selectedBase})
                </h3>
                <p>
                  Haz clic en cualquier día para aislar sus horas pico, horas muertas y lapsos de {intervalLabel} para unidades de 30–36 lugares.
                </p>
              </div>
              {selectedDay !== 'TODOS' && (
                <button
                  className="stats-time-btn active"
                  onClick={() => setSelectedDay('TODOS')}
                >
                  Ver Todos los Días
                </button>
              )}
            </div>

            <div className="days-summary-grid">
              {logistics.dailySummaries.map((d) => {
                const isSelected = selectedDay === d.day;
                const isStrongest = logistics.strongestDay?.day === d.day && d.avgPaxDay > 0;
                const isSlowest = logistics.slowestDay?.day === d.day && d.sampledDays > 0 && d.day !== logistics.strongestDay?.day;

                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => setSelectedDay(isSelected ? 'TODOS' : d.day)}
                    className={`day-summary-card ${isSelected ? 'selected' : ''}`}
                    style={{
                      borderColor: isSelected ? d.color : isStrongest ? '#10b981' : undefined,
                    }}
                  >
                    <div className="day-card-top">
                      <span style={{ fontWeight: 800, color: d.color }}>{d.day}</span>
                      {isStrongest && <span className="mini-tag tag-peak">MÁS FUERTE</span>}
                      {isSlowest && <span className="mini-tag tag-dead">MÁS BAJO</span>}
                    </div>

                    <div className="day-card-main">
                      {d.avgPaxDay.toLocaleString()}
                      <span>pax/día</span>
                    </div>

                    <div className="day-card-meta">
                      <span>{d.avgCorridasDay} salidas/día</span>
                      <span>{d.paxPerUnit} pax/u · {d.occupancyPct}%</span>
                    </div>

                    <div className="day-card-peaks">
                      <div className="day-peak-line">
                        <Flame size={12} color="#10b981" />
                        <span>Pico: <strong>{d.peakHour ? `${d.peakHour.shortLabel} (${d.peakHour.avgPax})` : '--'}</strong></span>
                      </div>
                      <div className="day-peak-line">
                        <Moon size={12} color="#f59e0b" />
                        <span>Muerta: <strong>{d.deadHour ? `${d.deadHour.shortLabel} (${d.deadHour.avgPax})` : '--'}</strong></span>
                      </div>
                    </div>
                    <div className="day-card-sample">Muestra: {d.sampledDays} {d.sampledDays === 1 ? 'día' : 'días'}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* GRÁFICO DE BARRAS POR HORA DEL DÍA (PICO vs NORMAL vs MUERTA) */}
          <div className="chart-panel">
            <div className="chart-header">
              <div>
                <h3>
                  <Zap size={20} color="var(--primary)" />
                  Curva Horaria de Pasaje Promedio ({selectedDay === 'TODOS' ? 'Todos los Días' : selectedDay} · {selectedBase})
                </h3>
                <p>
                  Pasajeros promedio por cada hora del día. Identifica de inmediato cuándo reforzar salidas y cuándo espaciar unidades.
                </p>
              </div>
              <div className="legend-box">
                <div className="legend-item">
                  <div className="legend-dot" style={{ background: 'linear-gradient(135deg, #10b981, #06b6d4)' }} />
                  <span>Hora Pico (≥72% máx)</span>
                </div>
                <div className="legend-item">
                  <div className="legend-dot" style={{ background: '#3b82f6' }} />
                  <span>Demanda Normal</span>
                </div>
                <div className="legend-item">
                  <div className="legend-dot" style={{ background: '#f59e0b' }} />
                  <span>Hora Muerta / Baja</span>
                </div>
              </div>
            </div>

            <div className="bar-chart-container">
              {logistics.hourlyAnalytics.map((h) => {
                const heightPct =
                  h.avgPax > 0 ? Math.max(8, Math.round((h.avgPax / logistics.maxHourAvgPax) * 100)) : 3;
                return (
                  <div key={h.hour} className="bar-column">
                    <div className="bar-tooltip">
                      <strong>{h.rangeLabel}</strong>
                      <div>{h.avgPax} pax prom/día ({h.avgCorridas} salidas)</div>
                      <div>{h.paxPerUnit} pax/unidad · Ocupación {h.occupancyPct}%</div>
                      {h.avgFrec > 0 && <div>Frecuencia prom: {h.avgFrec} min</div>}
                    </div>

                    <span className="bar-top-val">{h.avgPax > 0 ? h.avgPax : ''}</span>
                    <div className="bar-track">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`bar-fill tier-${h.tier}`}
                      />
                    </div>
                    <span className={`bar-label ${h.tier === 'pico' ? 'peak' : h.tier === 'muerta' ? 'dead' : ''}`}>
                      {h.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PANEL DUAL: VENTANAS DE 15/20/30 MINUTOS (MÁS GENTE / 30-36 LUGARES vs HORAS MUERTAS) */}
          <div className="dual-windows-grid">
            <div className="chart-panel" style={{ marginBottom: 0 }}>
              <div className="chart-header" style={{ marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ color: '#10b981' }}>
                    <TrendingUp size={19} color="#10b981" />
                    Mejores puntos de {intervalLabel} (Unidades 30–36 lug.)
                  </h3>
                  <p>Top 6 lapsos de {intervalLabel} donde sale más gente para llenar unidades grandes.</p>
                </div>
              </div>

              {logistics.top20MinPeak.length === 0 ? (
                <div className="empty-state-box">Sin registros de pasajeros en el filtro seleccionado.</div>
              ) : (
                <div className="window-list">
                  {logistics.top20MinPeak.map((slot, idx) => (
                    <div key={slot.key} className="window-item window-peak">
                      <div className="window-rank peak-rank">#{idx + 1}</div>
                      <div className="window-info">
                        <div className="window-time-row">
                          <span className="window-time">{slot.label}</span>
                          <span className={`slot20-pill pill-${slot.busTier}`}>{slot.tierLabel}</span>
                        </div>
                        <div className="window-sub">
                          {slot.avgCorridas} salidas/{intervalShort} · {slot.fillPct30}% de 30 lug ({slot.fillPct36}% de 36) · ≥30 en <strong>{slot.reliability30Pct}%</strong> días
                        </div>
                      </div>
                      <div className="window-val" style={{ color: '#10b981' }}>
                        {slot.avgPax} <small>pax</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="chart-panel" style={{ marginBottom: 0 }}>
              <div className="chart-header" style={{ marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ color: '#f59e0b' }}>
                    <TrendingDown size={19} color="#f59e0b" />
                    Lapsos de {intervalLabel} Muertos (Evitar 30–36 lug.)
                  </h3>
                  <p>Franjas de {intervalLabel} con menor pasaje donde conviene solo unidad chica o abrir frecuencia.</p>
                </div>
              </div>

              {logistics.top20MinDead.length === 0 ? (
                <div className="empty-state-box">Sin tramos muertos detectados en el filtro seleccionado.</div>
              ) : (
                <div className="window-list">
                  {logistics.top20MinDead.map((slot, idx) => (
                    <div key={slot.key} className="window-item window-dead">
                      <div className="window-rank dead-rank">#{idx + 1}</div>
                      <div className="window-info">
                        <div className="window-time-row">
                          <span className="window-time">{slot.label}</span>
                          <span className={`slot20-pill pill-${slot.busTier}`}>{slot.tierLabel}</span>
                        </div>
                        <div className="window-sub">
                          {slot.avgCorridas} salidas/{intervalShort} · máx {slot.maxDayPax} pax · {slot.fillPct30}% de 30 lug
                        </div>
                      </div>
                      <div className="window-val" style={{ color: '#f59e0b' }}>
                        {slot.avgPax} <small>pax</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* MATRIZ DIRECTA POR HORA DIVIDIDA EN LAPSOS DE 15/20/30/60 MINUTOS */}
          {renderSlot20Matrix(true)}

          {/* CONCLUSIONES LOGÍSTICAS ACCIONABLES */}
          <div className="chart-panel recommendations-panel" style={{ marginTop: '1.5rem' }}>
            <div className="chart-header" style={{ marginBottom: '1rem' }}>
              <div>
                <h3 style={{ color: 'var(--primary)' }}>
                  <Lightbulb size={20} color="var(--primary)" />
                  Conclusiones y Decisiones Logísticas Recomendadas
                </h3>
                <p>Generadas directamente a partir de los promedios reales del periodo seleccionado.</p>
              </div>
            </div>
            <div className="recommendations-grid">
              <div className="rec-card" style={{ borderLeftColor: '#a855f7' }}>
                <div className="rec-title" style={{ color: '#a855f7' }}>Despacho de Unidades 30–36 Lugares</div>
                <p>
                  {logistics.bus30_36Metrics.totalOptimalSlots > 0 ? (
                    <>
                      Se detectaron <strong>{logistics.bus30_36Metrics.totalOptimalSlots} lapsos de {intervalLabel}</strong> que llenan unidades de 30–36 lugares (
                      <strong>{logistics.bus30_36Metrics.countLleno36}</strong> llenan 36 lug. y{' '}
                      <strong>{logistics.bus30_36Metrics.countLleno30}</strong> llenan 30–35 lug.), sumando{' '}
                      <strong>{logistics.bus30_36Metrics.totalBuses30_36PerDay} salidas llenas/día</strong>. El punto más fuerte es{' '}
                      <strong>{logistics.top20MinPeak[0]?.label}</strong> ({logistics.top20MinPeak[0]?.avgPax} pax prom).
                    </>
                  ) : (
                    `En el promedio actual ningún lapso de ${intervalLabel} alcanza ≥30 pax por sí solo. Prueba ampliando el lapso (30 min o 1 hora), revisa los tramos parciales (22–29 pax) o selecciona un día fuerte específico.`
                  )}
                </p>
              </div>

              <div className="rec-card" style={{ borderLeftColor: '#10b981' }}>
                <div className="rec-title" style={{ color: '#10b981' }}>Refuerzo en Horas Pico</div>
                <p>
                  {logistics.peakHours[0] ? (
                    <>
                      La mayor demanda se concentra en <strong>{topPeakLabel}</strong> (hasta{' '}
                      <strong>{logistics.peakHours[0].avgPax} pax/hora</strong> y{' '}
                      <strong>{logistics.peakHours[0].occupancyPct}%</strong> de ocupación). Conviene
                      programar unidades de mayor capacidad y reducir el intervalo a{' '}
                      <strong>{Math.max(5, logistics.peakAvgFrec - 3)} min</strong>.
                    </>
                  ) : (
                    'Aún no hay suficientes registros con pasajeros para calcular recomendaciones de hora pico.'
                  )}
                </p>
              </div>

              <div className="rec-card" style={{ borderLeftColor: '#f59e0b' }}>
                <div className="rec-title" style={{ color: '#f59e0b' }}>Ahorro en Horas Muertas</div>
                <p>
                  {logistics.deadHours[0] ? (
                    <>
                      Las franjas más lentas ocurren en <strong>{topDeadLabel}</strong> (promedio de{' '}
                      <strong>{logistics.deadHours[0].avgPax} pax/hora</strong>, ocupación de{' '}
                      <strong>{logistics.deadHours[0].occupancyPct}%</strong>). Abrir la frecuencia a{' '}
                      <strong>{Math.min(30, Math.max(15, logistics.deadAvgFrec + 5))} min</strong> evita
                      despachar unidades casi vacías.
                    </>
                  ) : (
                    'No se detectan horas muertas pronunciadas en el rango seleccionado.'
                  )}
                </p>
              </div>

              <div className="rec-card" style={{ borderLeftColor: '#3b82f6' }}>
                <div className="rec-title" style={{ color: '#3b82f6' }}>Balance Semanal de Flota</div>
                <p>
                  {logistics.strongestDay && logistics.strongestDay.avgPaxDay > 0 ? (
                    <>
                      El día más fuerte es <strong>{logistics.strongestDay.day}</strong> (
                      <strong>{logistics.strongestDay.avgPaxDay.toLocaleString()} pax/día</strong>)
                      {logistics.slowestDay && logistics.slowestDay.day !== logistics.strongestDay.day ? (
                        <>
                          {' '}frente a <strong>{logistics.slowestDay.day}</strong> (
                          <strong>{logistics.slowestDay.avgPaxDay.toLocaleString()} pax/día</strong>).
                          Ajustar el rol de unidades para <strong>{logistics.strongestDay.day}</strong>{' '}
                          maximiza la captación de pasaje.
                        </>
                      ) : (
                        '.'
                      )}
                    </>
                  ) : (
                    'Registra más días de operación para habilitar el comparativo semanal automático.'
                  )}
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* =====================================================================
          VISTA DEDICADA: MESES CON MÁS PASAJE + CIERRE DIARIO DE ABORX POR BASE
         ===================================================================== */}
      {viewMode === 'mesesAborx' && renderMonthlyAndAborxPanels(true)}

      {/* =====================================================================
          VISTA 2: PLANEADOR DEDICADO DE TURNOS (15 / 20 / 30 MIN · 30-36 LUGARES)
         ===================================================================== */}
      {viewMode === 'turnos20' && (
        <>
          <div className="bus-summary-strip">
            <div className="bus-summary-box box-lleno36">
              <span className="bus-box-label">Llenan 36 lugares (≥36 pax)</span>
              <strong>{logistics.bus30_36Metrics.countLleno36}</strong>
              <small>lapsos de {intervalLabel} al día</small>
            </div>
            <div className="bus-summary-box box-lleno30">
              <span className="bus-box-label">Llenan 30–35 lugares</span>
              <strong>{logistics.bus30_36Metrics.countLleno30}</strong>
              <small>lapsos de {intervalLabel} al día</small>
            </div>
            <div className="bus-summary-box box-parcial">
              <span className="bus-box-label">Parciales (22–29 pax)</span>
              <strong>{logistics.bus30_36Metrics.countParcial}</strong>
              <small>viables consolidando salidas</small>
            </div>
            <div className="bus-summary-box box-total">
              <span className="bus-box-label">Salidas 30–36 recomendadas</span>
              <strong>{logistics.bus30_36Metrics.totalBuses30_36PerDay}</strong>
              <small>unidades grandes llenas / día</small>
            </div>
          </div>

          {renderSlot20Matrix(false)}

          {/* CRONOGRAMA ORDENADO DE PUNTOS ÓPTIMOS PARA ARMAR EL ROL */}
          <div className="chart-panel">
            <div className="chart-header" style={{ marginBottom: '1rem' }}>
              <div>
                <h3 style={{ color: '#10b981' }}>
                  <CheckCircle2 size={19} color="#10b981" />
                  Cronograma de Puntos Óptimos para Meter Unidades de 30–36 Lugares (Lapsos de {intervalLabel})
                </h3>
                <p>
                  Lista cronológica lista para armar tu rol: todos los lapsos de {intervalLabel} con promedio ≥30 pasajeros.
                </p>
              </div>
            </div>

            {logistics.optimal20MinSlots.length === 0 ? (
              <div className="empty-state-box">
                Ningún lapso de {intervalLabel} alcanza un promedio ≥30 pasajeros con los filtros actuales. Prueba cambiando a lapsos de 30 min o 1 hora, filtrando un día fuerte (ej. Lunes–Viernes) o revisando los tramos parciales (22–29 pax) arriba.
              </div>
            ) : (
              <div className="bus-schedule-grid">
                {logistics.optimal20MinSlots.map((slot) => (
                  <div key={slot.key} className={`bus-schedule-chip tier-${slot.busTier}`}>
                    <div className="bus-chip-top">
                      <strong>{slot.label}</strong>
                      <span className={`slot20-pill pill-${slot.busTier}`}>{slot.tierLabel}</span>
                    </div>
                    <div className="bus-chip-pax">
                      {slot.avgPax} pax prom <small>(máx {slot.maxDayPax})</small>
                    </div>
                    <div className="bus-chip-meta">
                      <span>{slot.busesRecommended}× unidad 30-36</span>
                      <span>≥30 en <strong>{slot.reliability30Pct}%</strong> días</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* =====================================================================
          VISTA 3: MAPA DE CALOR (7 DÍAS × HORAS DEL DÍA)
         ===================================================================== */}
      {viewMode === 'heatmap' && (
        <div className="chart-panel">
          <div className="chart-header">
            <div>
              <h3>
                <Grid size={20} color="var(--primary)" />
                Mapa de Calor Logístico — Pasajeros Promedio por Día y Hora ({selectedBase})
              </h3>
              <p>
                Cruce completo de los 7 días contra cada hora operativa. Verde intenso = hora pico; tono tenue = hora muerta.
              </p>
            </div>
          </div>

          <div className="heatmap-scroll">
            <table className="heatmap-table">
              <thead>
                <tr>
                  <th>Día</th>
                  {HOURS_LIST.map((h) => (
                    <th key={h}>{h.slice(0, 2)}h</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logistics.heatmapMatrix.map((row) => (
                  <tr key={row.day}>
                    <td className="heatmap-day-cell">
                      <strong>{row.shortDay}</strong>
                      <small>N={row.sampledDays}</small>
                    </td>
                    {row.cells.map((cell) => {
                      const ratio = cell.avgPax / logistics.heatmapMax;
                      let bg = 'rgba(148, 163, 184, 0.06)';
                      let color = 'var(--text-muted)';
                      if (cell.avgPax > 0) {
                        if (ratio >= 0.72) {
                          bg = 'rgba(16, 185, 129, 0.85)';
                          color = '#ffffff';
                        } else if (ratio >= 0.45) {
                          bg = 'rgba(59, 130, 246, 0.55)';
                          color = '#ffffff';
                        } else if (ratio >= 0.2) {
                          bg = 'rgba(245, 158, 11, 0.35)';
                          color = 'var(--text-main)';
                        } else {
                          bg = 'rgba(245, 158, 11, 0.14)';
                          color = 'var(--text-muted)';
                        }
                      }
                      return (
                        <td
                          key={cell.hour}
                          className="heatmap-cell"
                          style={{ background: bg, color }}
                          title={`${row.day} ${formatHourRange(cell.hour)}: ${cell.avgPax} pax prom (${cell.avgCorridas} salidas)`}
                        >
                          {cell.avgPax > 0 ? cell.avgPax : cell.hasData ? '0' : '·'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          VISTA 4: TABLA LOGÍSTICA DETALLADA HORA POR HORA
         ===================================================================== */}
      {viewMode === 'tabla' && (
        <div className="chart-panel">
          <div className="chart-header">
            <div>
              <h3>
                <TableIcon size={20} color="var(--primary)" />
                Desglose Logístico Hora por Hora ({selectedDay === 'TODOS' ? 'Todos los Días' : selectedDay} · {selectedBase})
              </h3>
              <p>
                Datos concretos por franja horaria con desglose en {slotInterval === 60 ? 'lapsos de 1 hora' : `${logistics.slotMeta.count} turnos de ${slotInterval} minutos`} y recomendación de despacho.
              </p>
            </div>
            <div className="stats-time-pills" title="Tamaño de cada lapso por hora">
              {([15, 20, 30, 60] as const).map((mins) => (
                <button
                  key={mins}
                  onClick={() => setSlotInterval(mins)}
                  className={`stats-time-btn ${slotInterval === mins ? 'active' : ''}`}
                >
                  {mins === 60 ? '1 hora' : `${mins} min`}
                </button>
              ))}
            </div>
          </div>

          <div className="heatmap-scroll">
            <table className="logistics-detail-table">
              <thead>
                <tr>
                  <th>Franja Horaria</th>
                  <th>Clasificación</th>
                  <th>PAX Prom / Día</th>
                  <th>{slotInterval === 60 ? 'Lapso 1h (Bus 30-36)' : `Turnos ${slotInterval}m (${logistics.slotMeta.marks.join(' | ')})`}</th>
                  <th>Salidas Prom</th>
                  <th>PAX / Unidad</th>
                  <th>Ocupación</th>
                  <th>Frec. Prom</th>
                  <th>Acción Logística Sugerida</th>
                </tr>
              </thead>
              <tbody>
                {logistics.hourlyAnalytics
                  .filter((h) => h.totalCorridas > 0)
                  .map((h) => {
                    const slotRow = logistics.hourly20MinRows.find((r) => r.hour === h.hour);
                    return (
                      <tr key={h.hour}>
                        <td><strong>{h.rangeLabel}</strong></td>
                        <td>
                          <span className={`tier-badge badge-${h.tier}`}>
                            {h.tier === 'pico' ? 'HORA PICO' : h.tier === 'muerta' ? 'HORA MUERTA' : 'NORMAL'}
                          </span>
                        </td>
                        <td><strong>{h.avgPax}</strong> pax</td>
                        <td>
                          <div className="table-slot20-mini">
                            {slotRow?.slots.map((s) => (
                              <span
                                key={s.key}
                                className={`mini-slot-pill pill-${s.busTier}`}
                                title={`${s.label}: ${s.avgPax} pax prom (${s.tierLabel})`}
                              >
                                {s.mark} <strong>{s.avgPax}</strong>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>{h.avgCorridas}</td>
                        <td>{h.paxPerUnit} pax</td>
                        <td>
                          <div className="occ-cell">
                            <div className="occ-bar">
                              <div
                                style={{
                                  width: `${Math.min(100, h.occupancyPct)}%`,
                                  background:
                                    h.occupancyPct >= 85
                                      ? '#10b981'
                                      : h.occupancyPct >= 45
                                      ? '#3b82f6'
                                      : '#f59e0b',
                                }}
                              />
                            </div>
                            <span>{h.occupancyPct}%</span>
                          </div>
                        </td>
                        <td>{h.avgFrec > 0 ? `${h.avgFrec} min` : '--'}</td>
                        <td style={{ textAlign: 'left', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                          {slotRow?.hasOptimalSlot ? (
                            <strong style={{ color: '#10b981' }}>{slotRow.dispatchPlan}</strong>
                          ) : (
                            h.recommendation
                          )}
                        </td>
                      </tr>
                    );
                  })}
                {logistics.hourlyAnalytics.every((h) => h.totalCorridas === 0) && (
                  <tr>
                    <td colSpan={9} style={{ padding: '2rem', color: 'var(--text-muted)' }}>
                      No hay registros operativos en el periodo y filtros seleccionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
