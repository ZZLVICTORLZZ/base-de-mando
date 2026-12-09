import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Bus,
  Activity,
  AlertCircle,
  RefreshCw,
  Plus,
  CreditCard,
  ArrowLeft,
  CheckCircle2,
  Trash2,
  Eye,
  Receipt,
  Wallet,
  ClipboardList,
  RotateCcw,
  Save,
  Lock,
  User,
  Calendar,
  MapPin,
} from 'lucide-react';
import { supabase } from '../core/supabaseClient';
import {
  RUBROS_ADMIN_LIST,
  AFOROS_STORAGE_KEY,
  makeEmptyRubros,
  normalizeRubros,
  sumRubros,
  getCurrentBdmUserName,
  matchesDateRange,
  type RubroKey,
  type RubrosMap,
} from '../../lib/aforoRubrosStore';
import './Monitoreo.css';

// =========================================================================
// TIPOS DEL MÓDULO DE AFORO (LIGA DE MONITOREO)
// =========================================================================
type DestinoMV = 'Indios Verdes' | 'Nuevos Paseos';

interface UnidadCargada {
  id?: string | number;
  tarjetaId: string;
  eco: string;
  tipo: string;
  marca: string;
  modelo: string;
  anio: string;
  capacidad: number;
  modalidad: string;
}

interface MediaVuelta {
  id: string;
  numero: number;
  destino: DestinoMV;
  hora: string;
  conteoPorTarifa: Record<string, number>; // precio -> cantidad de pasajeros
  cortesias?: string[]; // nombres de pasajeros de cortesía ($0)
  totalPax: number;
  subtotal: number;
}

interface GastoItem {
  id: string;
  concepto: string;
  monto: number;
  esFijo?: boolean;
}

interface AforoHoja {
  id: string;
  folio: string;
  fecha: string;
  creadoEn: string;
  cerradoEn?: string;
  estado: 'abierto' | 'cerrado';
  unidad: UnidadCargada;
  operador: string;
  monitoreadoPor?: string;
  recaudadoPor?: string;
  ruta: string;
  vueltasCuenta?: number; // Para unidades en modalidad "A Cuenta"
  mediasVueltas: MediaVuelta[];
  gastos: GastoItem[];
  sueldoModo: 'fijo' | 'porcentaje';
  sueldoValor: number;
  sueldoCalculado: number;
  bonos: number;
  rubros: RubrosMap;
  totalRubros: number;
  recaudado?: boolean;
  recaudacionId?: string;
  totalPax: number;
  ingresoBruto: number;
  totalGastos: number;
  saldoNeto: number;
}

const STORAGE_KEY = AFOROS_STORAGE_KEY;
const DEFAULT_FARES = [14, 37, 47, 55];
const DEFAULT_GASTOS_CONCEPTOS = [
  'Casetas',
  'Diésel',
  'Despachadores',
  'Pensión',
];

function makeInitialGastos(): GastoItem[] {
  return DEFAULT_GASTOS_CONCEPTOS.map((concepto, idx) => ({
    id: `g_base_${idx}`,
    concepto,
    monto: 0,
    esFijo: true,
  }));
}

function normalizeGastosForHoja(savedGastos?: GastoItem[]): GastoItem[] {
  const base = makeInitialGastos();
  if (!savedGastos || savedGastos.length === 0) return base;

  const extras: GastoItem[] = [];
  savedGastos.forEach((sg) => {
    const match = base.find((b) => b.concepto.toLowerCase() === sg.concepto.toLowerCase());
    if (match) {
      match.monto = Number(sg.monto) || 0;
    } else if ((Number(sg.monto) || 0) > 0 || !sg.esFijo) {
      extras.push({ ...sg, monto: Number(sg.monto) || 0, esFijo: false });
    }
  });
  return [...base, ...extras];
}

function getNowTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatMoney(val: number): string {
  return `$${val.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function generateFolio(): string {
  const now = new Date();
  const ymd = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rnd = Math.floor(100 + Math.random() * 900);
  return `AF-${ymd}-${rnd}`;
}

function isUnidadACuenta(modalidad?: string): boolean {
  const m = String(modalidad || '').toLowerCase();
  return m.includes('cuenta') && !m.includes('aforo');
}

export const Monitoreo = () => {
  // Sub-flujo dentro de Monitoreo: bandeja principal -> registro por tarjeta -> hoja de aforo
  const [aforoView, setAforoView] = useState<'bandeja' | 'registro' | 'hoja'>('bandeja');
  const [currentUserName, setCurrentUserName] = useState<string>('Usuario BDM');

  useEffect(() => {
    getCurrentBdmUserName().then(setCurrentUserName);
  }, []);

  // Lista persistente de aforos hechos
  const [aforosList, setAforosList] = useState<AforoHoja[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Error leyendo aforos guardados:', e);
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(aforosList));
    } catch (e) {
      console.error('Error guardando aforos:', e);
    }
  }, [aforosList]);

  // Filtros de bandeja
  const [searchBandeja, setSearchBandeja] = useState('');
  const [filterEstado, setFilterEstado] = useState<'todos' | 'cerrado' | 'abierto'>('todos');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');

  // =========================================================================
  // PASO 1: REGISTRO POR ID DE TARJETA DE LA UNIDAD
  // =========================================================================
  const [tarjetaInput, setTarjetaInput] = useState('');
  const [buscandoTarjeta, setBuscandoTarjeta] = useState(false);
  const [tarjetaError, setTarjetaError] = useState<string | null>(null);
  const [unidadEncontrada, setUnidadEncontrada] = useState<UnidadCargada | null>(null);
  const [registroOperador, setRegistroOperador] = useState('');
  const [registroRuta, setRegistroRuta] = useState('Indios Verdes ↔ Nuevos Paseos');
  const [registroFecha, setRegistroFecha] = useState(getTodayISO);
  const [operadoresCatalogo, setOperadoresCatalogo] = useState<string[]>([]);

  useEffect(() => {
    supabase
      .from('operadores')
      .select('nombre')
      .order('nombre')
      .limit(200)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setOperadoresCatalogo(data.map((o: any) => o.nombre).filter(Boolean));
        }
      });
  }, []);

  const handleBuscarTarjeta = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = tarjetaInput.trim();
    if (!q) return;

    setBuscandoTarjeta(true);
    setTarjetaError(null);
    setUnidadEncontrada(null);

    try {
      const { data: unidadesData, error } = await supabase
        .from('unidades')
        .select('*')
        .limit(500);

      if (error) throw error;

      const qLower = q.toLowerCase();
      const found = (unidadesData || []).find((u: any) => {
        const token = String(u.qr_token || '').toLowerCase();
        const numero = String(u.numero || '').toLowerCase();
        const idStr = String(u.id || '').toLowerCase();
        const serie = String(u.serie || '').toLowerCase();
        return (
          (token && (token === qLower || token.startsWith(qLower))) ||
          numero === qLower ||
          idStr === qLower ||
          (serie && serie === qLower)
        );
      });

      if (found) {
        setUnidadEncontrada({
          id: found.id,
          tarjetaId: found.qr_token ? String(found.qr_token).slice(0, 12).toUpperCase() : `TAR-${found.numero}`,
          eco: String(found.numero || q),
          tipo: found.tipo || 'Unidad',
          marca: found.marca || '--',
          modelo: found.modelo || '--',
          anio: String(found.anio || found.año || '--'),
          capacidad: Number(found.capacidad || 19),
          modalidad: found.modalidad || 'A Cuenta',
        });
      } else {
        setTarjetaError(
          `No se encontró una unidad registrada con el ID "${q}". Puedes verificar el número o continuar en modo manual para pruebas.`
        );
      }
    } catch (err) {
      console.error('Error buscando tarjeta:', err);
      setTarjetaError('Error al consultar Supabase. Puedes abrir la hoja con captura manual.');
    } finally {
      setBuscandoTarjeta(false);
    }
  };

  const usarUnidadManual = () => {
    const q = tarjetaInput.trim() || '001';
    setUnidadEncontrada({
      tarjetaId: q.toUpperCase(),
      eco: q.replace(/[^0-9A-Za-z-]/g, ''),
      tipo: 'Sprinter / Autobús',
      marca: 'Registro Manual',
      modelo: '--',
      anio: '--',
      capacidad: 36,
      modalidad: 'A Cuenta',
    });
    setTarjetaError(null);
  };

  // =========================================================================
  // PASO 2: HOJA DE AFORO ACTIVA (MEDIA LUNA + MEDIAS VUELTAS + BALANCE)
  // =========================================================================
  const [activeHojaId, setActiveHojaId] = useState<string | null>(null);
  const [activeFolio, setActiveFolio] = useState<string>('');
  const [activeEstado, setActiveEstado] = useState<'abierto' | 'cerrado'>('abierto');
  const [activeUnidad, setActiveUnidad] = useState<UnidadCargada | null>(null);
  const [activeOperador, setActiveOperador] = useState('');
  const [activeMonitoreadoPor, setActiveMonitoreadoPor] = useState('');
  const [activeRuta, setActiveRuta] = useState('');
  const [activeFecha, setActiveFecha] = useState(getTodayISO);

  // Media Vuelta en captura (Media Luna)
  const [faresList, setFaresList] = useState<number[]>(DEFAULT_FARES);
  const [selectedFare, setSelectedFare] = useState<number | null>(DEFAULT_FARES[0]);
  const [customFareInput, setCustomFareInput] = useState('');
  const [cortesiaNombreInput, setCortesiaNombreInput] = useState('');
  const [currentCortesias, setCurrentCortesias] = useState<string[]>([]);
  const [currentDestino, setCurrentDestino] = useState<DestinoMV>('Indios Verdes');
  const [currentHora, setCurrentHora] = useState(getNowTimeHHMM);
  const [currentCounts, setCurrentCounts] = useState<Record<string, number>>({});
  const qtyInputRef = useRef<HTMLInputElement | null>(null);

  // Medias vueltas guardadas (Columna Derecha Arriba)
  const [mediasVueltas, setMediasVueltas] = useState<MediaVuelta[]>([]);

  // Balance de gastos verticales, sueldo, bonos y 8 rubros (solo registro)
  const [gastos, setGastos] = useState<GastoItem[]>(makeInitialGastos);
  const [extraGastoNombre, setExtraGastoNombre] = useState('');
  const [sueldoModo, setSueldoModo] = useState<'fijo' | 'porcentaje'>('fijo');
  const [sueldoValor, setSueldoValor] = useState<string>('0');
  const [bonosValor, setBonosValor] = useState<string>('0');
  const [rubros, setRubros] = useState<RubrosMap>(makeEmptyRubros);

  // Campos exclusivos para unidades "A Cuenta"
  const [vueltasCuentaInput, setVueltasCuentaInput] = useState<string>('');
  const [cuentaUtilidadInput, setCuentaUtilidadInput] = useState<string>('');

  const abrirNuevoRegistro = () => {
    setTarjetaInput('');
    setUnidadEncontrada(null);
    setTarjetaError(null);
    setRegistroOperador('');
    setRegistroFecha(getTodayISO());
    setAforoView('registro');
  };

  const iniciarHojaDeAforo = () => {
    if (!unidadEncontrada) return;
    setActiveHojaId(`af_${Date.now()}`);
    setActiveFolio(generateFolio());
    setActiveEstado('abierto');
    setActiveUnidad(unidadEncontrada);
    setActiveOperador(registroOperador.trim() || 'Operador por asignar');
    setActiveMonitoreadoPor(currentUserName);
    setActiveRuta(registroRuta.trim() || 'Indios Verdes ↔ Nuevos Paseos');
    setActiveFecha(registroFecha || getTodayISO());
    setMediasVueltas([]);
    setCurrentCounts({});
    setCurrentCortesias([]);
    setCortesiaNombreInput('');
    setSelectedFare(faresList[0] ?? 14);
    setCurrentDestino('Indios Verdes');
    setCurrentHora(getNowTimeHHMM());
    setGastos(makeInitialGastos());
    setExtraGastoNombre('');
    setSueldoModo('fijo');
    setSueldoValor('0');
    setBonosValor('0');
    setRubros(makeEmptyRubros());
    setVueltasCuentaInput('');
    setCuentaUtilidadInput('');
    setAforoView('hoja');
  };

  const abrirHojaExistente = (hoja: AforoHoja) => {
    setActiveHojaId(hoja.id);
    setActiveFolio(hoja.folio);
    setActiveEstado(hoja.estado);
    setActiveUnidad(hoja.unidad);
    setActiveOperador(hoja.operador);
    setActiveMonitoreadoPor(hoja.monitoreadoPor || currentUserName);
    setActiveRuta(hoja.ruta);
    setActiveFecha(hoja.fecha);
    const normalizedMVs: MediaVuelta[] = (hoja.mediasVueltas || []).map((mv: any) => ({
      ...mv,
      destino:
        mv.destino === 'Indios Verdes' || mv.destino === 'Nuevos Paseos'
          ? mv.destino
          : mv.sentido === 'Regreso'
          ? 'Nuevos Paseos'
          : 'Indios Verdes',
    }));
    setMediasVueltas(normalizedMVs);
    setCurrentCounts({});
    setCurrentCortesias([]);
    setCortesiaNombreInput('');
    setSelectedFare(faresList[0] ?? 14);
    setCurrentDestino(normalizedMVs.length % 2 === 0 ? 'Indios Verdes' : 'Nuevos Paseos');
    setCurrentHora(getNowTimeHHMM());
    setGastos(normalizeGastosForHoja(hoja.gastos));
    setExtraGastoNombre('');
    setSueldoModo(hoja.sueldoModo || 'fijo');
    setSueldoValor(String(hoja.sueldoValor ?? 0));
    setBonosValor(String(hoja.bonos ?? 0));
    setRubros(normalizeRubros(hoja.rubros));
    setVueltasCuentaInput(hoja.vueltasCuenta ? String(hoja.vueltasCuenta) : '');
    setCuentaUtilidadInput(isUnidadACuenta(hoja.unidad?.modalidad) && hoja.saldoNeto ? String(hoja.saldoNeto) : '');
    setAforoView('hoja');
  };

  // Selección de tarifa en la Media Luna -> habilita edición de cantidad en el centro
  const selectFareInMediaLuna = (price: number) => {
    setSelectedFare(price);
    setTimeout(() => {
      qtyInputRef.current?.focus();
      qtyInputRef.current?.select();
    }, 20);
  };

  const setFareQuantity = (price: number, qtyRaw: number) => {
    if (activeEstado === 'cerrado') return;
    const qty = Math.max(0, Math.floor(qtyRaw));
    const key = String(price);
    setCurrentCounts((prev) => {
      if (qty === 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return { ...prev, [key]: qty };
    });
  };

  const adjustSelectedFareQty = (delta: number) => {
    if (selectedFare === null || activeEstado === 'cerrado') return;
    const current = currentCounts[String(selectedFare)] || 0;
    setFareQuantity(selectedFare, current + delta);
  };

  const handleAddCustomFare = () => {
    const val = parseFloat(customFareInput);
    if (isNaN(val) || val <= 0) return;
    if (!faresList.includes(val)) {
      setFaresList((prev) => [...prev, val].sort((a, b) => a - b));
    }
    selectFareInMediaLuna(val);
    setCustomFareInput('');
  };

  const handleAddCortesia = () => {
    if (activeEstado === 'cerrado') return;
    const nombre = cortesiaNombreInput.trim();
    if (!nombre) return;
    setCurrentCortesias((prev) => [...prev, nombre]);
    setCortesiaNombreInput('');
  };

  const removeCortesia = (index: number) => {
    if (activeEstado === 'cerrado') return;
    setCurrentCortesias((prev) => prev.filter((_, idx) => idx !== index));
  };

  const currentMvTotals = useMemo(() => {
    let pax = currentCortesias.length; // cortesías cuentan como pasajeros a $0
    let money = 0;
    Object.entries(currentCounts).forEach(([priceStr, qty]) => {
      const p = parseFloat(priceStr);
      if (!isNaN(p) && qty > 0) {
        pax += qty;
        money += p * qty;
      }
    });
    return { pax, money };
  }, [currentCounts, currentCortesias]);

  const agregarMediaVuelta = () => {
    if (activeEstado === 'cerrado') return;
    if (currentMvTotals.pax === 0) return;

    const nuevaMv: MediaVuelta = {
      id: `mv_${Date.now()}`,
      numero: mediasVueltas.length + 1,
      destino: currentDestino,
      hora: currentHora || getNowTimeHHMM(),
      conteoPorTarifa: { ...currentCounts },
      cortesias: [...currentCortesias],
      totalPax: currentMvTotals.pax,
      subtotal: currentMvTotals.money,
    };

    setMediasVueltas((prev) => [...prev, nuevaMv]);
    setCurrentCounts({});
    setCurrentCortesias([]);
    setCortesiaNombreInput('');
    setCurrentDestino((prev) => (prev === 'Indios Verdes' ? 'Nuevos Paseos' : 'Indios Verdes'));
    setCurrentHora(getNowTimeHHMM());
  };

  const eliminarMediaVuelta = (id: string) => {
    if (activeEstado === 'cerrado') return;
    setMediasVueltas((prev) =>
      prev
        .filter((mv) => mv.id !== id)
        .map((mv, idx) => ({ ...mv, numero: idx + 1 }))
    );
  };

  // Gastos Verticales (todos visibles a la vez)
  const actualizarMontoGasto = (id: string, rawVal: string) => {
    if (activeEstado === 'cerrado') return;
    const num = rawVal === '' ? 0 : Math.max(0, parseFloat(rawVal) || 0);
    setGastos((prev) => prev.map((g) => (g.id === id ? { ...g, monto: num } : g)));
  };

  const agregarConceptoExtraGasto = () => {
    if (activeEstado === 'cerrado') return;
    const nombre = extraGastoNombre.trim();
    if (!nombre) return;
    setGastos((prev) => [
      ...prev,
      { id: `g_ext_${Date.now()}`, concepto: nombre, monto: 0, esFijo: false },
    ]);
    setExtraGastoNombre('');
  };

  const eliminarGastoExtra = (id: string) => {
    if (activeEstado === 'cerrado') return;
    setGastos((prev) => prev.filter((g) => g.id !== id));
  };

  const actualizarRubro = (key: RubroKey, rawVal: string) => {
    if (activeEstado === 'cerrado') return;
    const num = rawVal === '' ? 0 : Math.max(0, parseFloat(rawVal) || 0);
    setRubros((prev) => ({ ...prev, [key]: num }));
  };

  const activeIsACuenta = isUnidadACuenta(activeUnidad?.modalidad);

  const hojaResumen = useMemo(() => {
    const totalRubros = sumRubros(rubros);
    const rubrosConMonto = RUBROS_ADMIN_LIST.filter((r) => (Number(rubros[r.key]) || 0) > 0).length;

    if (activeIsACuenta) {
      const vueltasNum = Math.max(0, parseFloat(vueltasCuentaInput) || 0);
      const utilidadNum = Math.max(0, parseFloat(cuentaUtilidadInput) || 0);
      return {
        totalPax: 0,
        vueltasNum,
        ingresoBruto: utilidadNum,
        totalGastos: 0,
        gastosConMonto: 0,
        sueldoCalculado: 0,
        bonosNum: 0,
        totalRubros,
        rubrosConMonto,
        saldoNeto: utilidadNum,
      };
    }

    const totalPax = mediasVueltas.reduce((acc, mv) => acc + mv.totalPax, 0);
    const ingresoBruto = mediasVueltas.reduce((acc, mv) => acc + mv.subtotal, 0);
    const totalGastos = gastos.reduce((acc, g) => acc + (Number(g.monto) || 0), 0);
    const gastosConMonto = gastos.filter((g) => (Number(g.monto) || 0) > 0).length;
    const sueldoNum = parseFloat(sueldoValor) || 0;
    const sueldoCalculado =
      sueldoModo === 'porcentaje'
        ? Math.round(ingresoBruto * (sueldoNum / 100) * 100) / 100
        : sueldoNum;
    const bonosNum = Math.max(0, parseFloat(bonosValor) || 0);
    const saldoNeto = ingresoBruto - totalGastos - sueldoCalculado - bonosNum;

    return {
      totalPax,
      vueltasNum: mediasVueltas.length / 2,
      ingresoBruto,
      totalGastos,
      gastosConMonto,
      sueldoCalculado,
      bonosNum,
      totalRubros,
      rubrosConMonto,
      saldoNeto,
    };
  }, [activeIsACuenta, vueltasCuentaInput, cuentaUtilidadInput, mediasVueltas, gastos, sueldoModo, sueldoValor, bonosValor, rubros]);

  const guardarHoja = (cerrar: boolean) => {
    if (!activeUnidad || !activeHojaId) return;

    if (activeIsACuenta) {
      if (cerrar && hojaResumen.vueltasNum <= 0) {
        alert('Ingresa la cantidad de vueltas que dio la unidad antes de cerrar.');
        return;
      }
      if (cerrar && hojaResumen.saldoNeto <= 0) {
        alert('Ingresa la cuenta (utilidad) que dejará la unidad antes de cerrar.');
        return;
      }
    } else if (cerrar && mediasVueltas.length === 0) {
      alert('Agrega al menos una media vuelta antes de cerrar el aforo.');
      return;
    }

    const existing = aforosList.find((x) => x.id === activeHojaId);
    const payload: AforoHoja = {
      id: activeHojaId,
      folio: activeFolio,
      fecha: activeFecha,
      creadoEn: existing?.creadoEn || new Date().toISOString(),
      cerradoEn: cerrar ? new Date().toISOString() : undefined,
      estado: cerrar ? 'cerrado' : 'abierto',
      unidad: activeUnidad,
      operador: activeOperador,
      monitoreadoPor: existing?.monitoreadoPor || activeMonitoreadoPor || currentUserName,
      recaudadoPor: existing?.recaudadoPor,
      ruta: activeRuta,
      vueltasCuenta: activeIsACuenta ? hojaResumen.vueltasNum : undefined,
      mediasVueltas: activeIsACuenta ? [] : mediasVueltas,
      gastos: activeIsACuenta ? [] : gastos,
      sueldoModo: activeIsACuenta ? 'fijo' : sueldoModo,
      sueldoValor: activeIsACuenta ? 0 : parseFloat(sueldoValor) || 0,
      sueldoCalculado: hojaResumen.sueldoCalculado,
      bonos: hojaResumen.bonosNum,
      rubros: normalizeRubros(rubros),
      totalRubros: hojaResumen.totalRubros,
      recaudado: existing?.recaudado || false,
      recaudacionId: existing?.recaudacionId,
      totalPax: hojaResumen.totalPax,
      ingresoBruto: hojaResumen.ingresoBruto,
      totalGastos: hojaResumen.totalGastos,
      saldoNeto: hojaResumen.saldoNeto,
    };

    setAforosList((prev) => {
      const exists = prev.some((x) => x.id === payload.id);
      if (exists) {
        return prev.map((x) => (x.id === payload.id ? payload : x));
      }
      return [payload, ...prev];
    });

    setActiveEstado(payload.estado);
    setAforoView('bandeja');
  };

  const eliminarAforoDeBandeja = (id: string, folio: string) => {
    if (!window.confirm(`¿Eliminar el aforo ${folio} de la bandeja?`)) return;
    setAforosList((prev) => prev.filter((a) => a.id !== id));
  };

  const bandejaFiltrada = useMemo(() => {
    const q = searchBandeja.trim().toLowerCase();
    return aforosList.filter((a) => {
      if (filterEstado !== 'todos' && a.estado !== filterEstado) return false;
      if (!matchesDateRange(a.fecha, fechaDesde, fechaHasta)) return false;
      if (!q) return true;
      return (
        a.folio.toLowerCase().includes(q) ||
        a.unidad.eco.toLowerCase().includes(q) ||
        a.unidad.tarjetaId.toLowerCase().includes(q) ||
        a.operador.toLowerCase().includes(q) ||
        (a.monitoreadoPor || '').toLowerCase().includes(q) ||
        a.fecha.includes(q)
      );
    });
  }, [aforosList, searchBandeja, filterEstado, fechaDesde, fechaHasta]);

  const bandejaKpis = useMemo(() => {
    const cerrados = aforosList.filter((a) => a.estado === 'cerrado').length;
    const totalPax = aforosList.reduce((acc, a) => acc + a.totalPax, 0);
    const totalBruto = aforosList.reduce((acc, a) => acc + a.ingresoBruto, 0);
    const totalNeto = aforosList.reduce((acc, a) => acc + a.saldoNeto, 0);
    return { total: aforosList.length, cerrados, totalPax, totalBruto, totalNeto };
  }, [aforosList]);

  // Posicionamiento geométrico de los botones sobre el arco semicircular (Media Luna)
  const getMediaLunaPosition = (index: number, total: number) => {
    const angleDeg = total <= 1 ? 90 : 178 - (index * 176) / (total - 1);
    const angleRad = (angleDeg * Math.PI) / 180;
    const centerX = 50;
    const centerY = 88;
    const radiusX = 43;
    const radiusY = 72;
    const left = centerX + radiusX * Math.cos(angleRad);
    const top = centerY - radiusY * Math.sin(angleRad);
    return { left: `${left}%`, top: `${top}%` };
  };

  const selectedFareQty = selectedFare !== null ? currentCounts[String(selectedFare)] || 0 : 0;

  return (
    <div className="mon-container">
      {/* CABECERA PRINCIPAL DE MONITOREO */}
      <div className="mon-header">
        <div className="mon-title-row">
          <div className="mon-badge-icon">
            <ClipboardList size={24} />
          </div>
          <div>
            <h1 className="page-title title-gradient" style={{ margin: 0 }}>
              Liga de Monitoreo — Aforos
            </h1>
            <p className="page-subtitle" style={{ margin: 0, marginTop: '3px' }}>
              Bandeja de aforos por tarjeta, hoja de medias vueltas con media luna de tarifas y balance de gastos.
            </p>
          </div>
        </div>

        <div className="mon-tabs-bar">
          {aforoView === 'bandeja' ? (
            <button className="mon-primary-btn" onClick={abrirNuevoRegistro}>
              <Plus size={18} />
              Nuevo Aforo
            </button>
          ) : (
            <button className="mon-secondary-btn" onClick={() => setAforoView('bandeja')}>
              <ArrowLeft size={16} />
              Volver a Bandeja
            </button>
          )}
        </div>
      </div>

      {/* =====================================================================
          MÓDULO 1: BANDEJA PRINCIPAL DE AFOROS
         ===================================================================== */}
      {aforoView === 'bandeja' && (
        <>
          <div className="mon-kpi-row">
            <div className="mon-kpi-card">
              <span className="mon-kpi-label">Aforos Registrados</span>
              <span className="mon-kpi-val">{bandejaKpis.total}</span>
              <span className="mon-kpi-sub">
                {bandejaKpis.cerrados} cerrados · {bandejaKpis.total - bandejaKpis.cerrados} en curso
              </span>
            </div>
            <div className="mon-kpi-card">
              <span className="mon-kpi-label">Pasajeros Aforados</span>
              <span className="mon-kpi-val" style={{ color: '#06b6d4' }}>
                {bandejaKpis.totalPax.toLocaleString()}
              </span>
              <span className="mon-kpi-sub">acumulado en bandeja</span>
            </div>
            <div className="mon-kpi-card">
              <span className="mon-kpi-label">Ingreso Bruto Total</span>
              <span className="mon-kpi-val" style={{ color: '#3b82f6' }}>
                {formatMoney(bandejaKpis.totalBruto)}
              </span>
              <span className="mon-kpi-sub">suma de medias vueltas</span>
            </div>
            <div className="mon-kpi-card">
              <span className="mon-kpi-label">Utilidad Total (Unidades)</span>
              <span className="mon-kpi-val" style={{ color: '#10b981' }}>
                {formatMoney(bandejaKpis.totalNeto)}
              </span>
              <span className="mon-kpi-sub">ganancia neta sin rubros extra</span>
            </div>
          </div>

          <div className="mon-panel">
            <div className="mon-toolbar">
              <div className="mon-search-wrap">
                <Search
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Buscar por folio, ECO, ID tarjeta u operador..."
                  value={searchBandeja}
                  onChange={(e) => setSearchBandeja(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-color)', border: '1px solid var(--glass-border)', borderRadius: 8, padding: '6px 10px' }}>
                  <Calendar size={15} color="var(--primary)" />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>Desde</span>
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', fontSize: '0.8rem', fontWeight: 600, outline: 'none' }}
                  />
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>→</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>Hasta</span>
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', fontSize: '0.8rem', fontWeight: 600, outline: 'none' }}
                  />
                </div>
                <button
                  type="button"
                  className="mon-secondary-btn"
                  style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                  onClick={() => {
                    const hoy = getTodayISO();
                    setFechaDesde(hoy);
                    setFechaHasta(hoy);
                  }}
                >
                  Hoy
                </button>
                {(fechaDesde || fechaHasta) && (
                  <button
                    type="button"
                    className="mon-secondary-btn"
                    style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                    onClick={() => {
                      setFechaDesde('');
                      setFechaHasta('');
                    }}
                  >
                    Todas
                  </button>
                )}
              </div>

              <div className="mon-nav-pills">
                {(['todos', 'cerrado', 'abierto'] as const).map((est) => (
                  <button
                    key={est}
                    className={`mon-nav-btn ${filterEstado === est ? 'active' : ''}`}
                    onClick={() => setFilterEstado(est)}
                  >
                    {est === 'todos' ? 'Todos' : est === 'cerrado' ? 'Cerrados' : 'En curso'}
                  </button>
                ))}
              </div>
            </div>

            {bandejaFiltrada.length === 0 ? (
              <div className="mon-empty-box">
                <ClipboardList size={42} color="var(--text-muted)" style={{ opacity: 0.5 }} />
                <strong style={{ color: 'var(--text-main)', fontSize: '1.05rem' }}>
                  {aforosList.length === 0
                    ? 'Aún no hay aforos registrados en la bandeja'
                    : 'No hay aforos que coincidan con tu búsqueda'}
                </strong>
                <span style={{ fontSize: '0.85rem', maxWidth: 420 }}>
                  Presiona <strong>+ Nuevo Aforo</strong> para ingresar el ID de la tarjeta de una unidad y comenzar a capturar medias vueltas con la media luna de tarifas.
                </span>
                <button className="mon-primary-btn" style={{ marginTop: 8 }} onClick={abrirNuevoRegistro}>
                  <Plus size={18} />
                  Crear Primer Aforo
                </button>
              </div>
            ) : (
              <div className="mon-table-scroll">
                <table className="mon-table">
                  <thead>
                    <tr>
                      <th>Folio / Fecha</th>
                      <th>Unidad (ECO)</th>
                      <th>ID Tarjeta</th>
                      <th>Operador</th>
                      <th>Monitoreó</th>
                      <th>Vueltas</th>
                      <th>PAX</th>
                      <th>Bruto / Cuenta</th>
                      <th>Gastos / Sueldo / Bonos</th>
                      <th>Utilidad</th>
                      <th>Rubros (Recaud.)</th>
                      <th>Estado</th>
                      <th style={{ textAlign: 'right' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bandejaFiltrada.map((af) => {
                      const esCuenta = isUnidadACuenta(af.unidad?.modalidad);
                      return (
                      <tr key={af.id}>
                        <td>
                          <strong>{af.folio}</strong>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{af.fecha}</div>
                        </td>
                        <td>
                          <strong style={{ color: 'var(--primary)' }}>ECO {af.unidad.eco}</strong>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '1px 6px', borderRadius: 99, background: esCuenta ? 'rgba(245,158,11,0.16)' : 'rgba(6,182,212,0.16)', color: esCuenta ? '#f59e0b' : '#06b6d4' }}>
                              {esCuenta ? 'A Cuenta' : 'A Aforo'}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{af.unidad.tipo}</span>
                          </div>
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{af.unidad.tarjetaId}</td>
                        <td>{af.operador}</td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          <strong style={{ color: 'var(--text-main)' }}>{af.monitoreadoPor || 'Sin registro'}</strong>
                          {af.recaudadoPor && (
                            <div style={{ fontSize: '0.7rem', color: '#10b981' }}>Recaudó: {af.recaudadoPor}</div>
                          )}
                        </td>
                        <td>
                          {esCuenta ? (
                            <strong>{af.vueltasCuenta ?? 0} vtas</strong>
                          ) : (
                            <>
                              <strong>{af.mediasVueltas.length}</strong> MV ({(af.mediasVueltas.length / 2).toFixed(1)} vtas)
                            </>
                          )}
                        </td>
                        <td>{esCuenta ? <span style={{ color: 'var(--text-muted)' }}>—</span> : <strong>{af.totalPax}</strong>}</td>
                        <td style={{ fontWeight: 700 }}>{formatMoney(af.ingresoBruto)}</td>
                        <td style={{ color: esCuenta ? 'var(--text-muted)' : '#ef4444', fontWeight: 700 }}>
                          {esCuenta ? '—' : `-${formatMoney(af.totalGastos + af.sueldoCalculado + (af.bonos || 0))}`}
                        </td>
                        <td style={{ color: af.saldoNeto >= 0 ? '#10b981' : '#ef4444', fontWeight: 900 }}>
                          {formatMoney(af.saldoNeto)}
                        </td>
                        <td style={{ color: '#c084fc', fontWeight: 800 }}>
                          +{formatMoney(af.totalRubros || 0)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                            <span className={`mon-status-pill ${af.estado}`}>
                              {af.estado === 'cerrado' ? <Lock size={11} /> : <Activity size={11} />}
                              {af.estado === 'cerrado' ? 'Cerrado' : 'En curso'}
                            </span>
                            {af.recaudado && (
                              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#10b981' }}>
                                ✓ Recaudado
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button
                            className="mon-secondary-btn"
                            style={{ padding: '5px 10px', marginRight: 6 }}
                            onClick={() => abrirHojaExistente(af)}
                          >
                            <Eye size={14} /> {af.estado === 'cerrado' ? 'Ver' : 'Continuar'}
                          </button>
                          <button
                            className="icon-danger-btn"
                            title="Eliminar aforo"
                            onClick={() => eliminarAforoDeBandeja(af.id, af.folio)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* =====================================================================
          MÓDULO 2: REGISTRO — INGRESO DE ID DE TARJETA DE LA UNIDAD
         ===================================================================== */}
      {aforoView === 'registro' && (
        <div className="mon-registro-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <CreditCard size={24} color="var(--primary)" />
            <h2 style={{ margin: 0, color: 'var(--text-main)' }}>Nuevo Aforo — Registro de Tarjeta</h2>
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Ingresa o escanea el <strong>ID de la tarjeta de la unidad</strong> (o número ECO) para cargar sus datos y abrir la hoja de aforo.
          </p>

          <form onSubmit={handleBuscarTarjeta} className="mon-card-input-row">
            <input
              type="text"
              className="mon-card-input"
              placeholder="Ej. ID de tarjeta QR, Serie o número ECO..."
              value={tarjetaInput}
              onChange={(e) => setTarjetaInput(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              disabled={buscandoTarjeta || !tarjetaInput.trim()}
              className="mon-primary-btn"
              style={{ background: 'var(--primary)', boxShadow: 'none' }}
            >
              {buscandoTarjeta ? <RefreshCw size={17} className="animate-spin" /> : <Search size={17} />}
              Cargar Unidad
            </button>
          </form>

          {tarjetaError && (
            <div
              style={{
                marginTop: '1rem',
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                color: 'var(--text-main)',
                fontSize: '0.84rem',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={17} color="#f59e0b" />
                {tarjetaError}
              </span>
              <button type="button" className="mon-secondary-btn" onClick={usarUnidadManual}>
                Continuar con "{tarjetaInput.trim()}" manual
              </button>
            </div>
          )}

          {unidadEncontrada && (
            <div className="mon-unit-preview">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#10b981', fontWeight: 800 }}>
                  <CheckCircle2 size={20} />
                  Datos de la Unidad Cargados
                </div>
                <span style={{ fontFamily: 'monospace', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  ID: {unidadEncontrada.tarjetaId}
                </span>
              </div>

              <div className="mon-unit-grid">
                <div className="mon-unit-field">
                  <small>Número ECO</small>
                  <strong style={{ color: 'var(--primary)', fontSize: '1.1rem' }}>ECO {unidadEncontrada.eco}</strong>
                </div>
                <div className="mon-unit-field">
                  <small>Tipo</small>
                  <strong>{unidadEncontrada.tipo}</strong>
                </div>
                <div className="mon-unit-field">
                  <small>Marca / Año</small>
                  <strong>{unidadEncontrada.marca} ({unidadEncontrada.anio})</strong>
                </div>
                <div className="mon-unit-field">
                  <small>Capacidad</small>
                  <strong>{unidadEncontrada.capacidad} lug.</strong>
                </div>
                <div className="mon-unit-field">
                  <small>Modalidad Detectada</small>
                  {unidadEncontrada.marca === 'Registro Manual' ? (
                    <select
                      className="mon-input-sm"
                      style={{ padding: '4px 6px', marginTop: 2, fontSize: '0.82rem' }}
                      value={unidadEncontrada.modalidad}
                      onChange={(e) =>
                        setUnidadEncontrada({ ...unidadEncontrada, modalidad: e.target.value })
                      }
                    >
                      <option value="A Cuenta">A Cuenta (Fijo)</option>
                      <option value="A Aforo">A Aforo (Media Luna)</option>
                    </select>
                  ) : (
                    <strong style={{ color: isUnidadACuenta(unidadEncontrada.modalidad) ? '#f59e0b' : '#06b6d4' }}>
                      {isUnidadACuenta(unidadEncontrada.modalidad) ? 'A Cuenta (Tabla Sencilla)' : 'A Aforo (Media Luna)'}
                    </strong>
                  )}
                </div>
              </div>

              <div className="mon-form-row">
                <div>
                  <label className="mon-field-label">Operador asignado</label>
                  <input
                    type="text"
                    list="mon-operadores-list"
                    className="mon-input-sm"
                    placeholder="Nombre del operador..."
                    value={registroOperador}
                    onChange={(e) => setRegistroOperador(e.target.value)}
                  />
                  <datalist id="mon-operadores-list">
                    {operadoresCatalogo.map((nombre) => (
                      <option key={nombre} value={nombre} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mon-field-label">Ruta / Servicio</label>
                  <input
                    type="text"
                    className="mon-input-sm"
                    value={registroRuta}
                    onChange={(e) => setRegistroRuta(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mon-field-label">Fecha de Aforo</label>
                  <input
                    type="date"
                    className="mon-input-sm"
                    value={registroFecha}
                    onChange={(e) => setRegistroFecha(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="mon-primary-btn"
                  style={{ padding: '12px 24px', fontSize: '0.95rem' }}
                  onClick={iniciarHojaDeAforo}
                >
                  <ClipboardList size={18} />
                  {isUnidadACuenta(unidadEncontrada.modalidad)
                    ? 'Comenzar Monitoreo A Cuenta'
                    : 'Comenzar Hoja de Aforo'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MÓDULO 3: HOJA DE AFORO (MEDIA LUNA IZQ | VUELTAS + BALANCE DER)
         ===================================================================== */}
      {aforoView === 'hoja' && activeUnidad && (
        <>
          {/* BANNER DE DATOS DE LA UNIDAD */}
          <div className="aforo-unit-banner">
            <div className="aforo-unit-chips">
              <span className="aforo-chip" style={{ borderColor: 'var(--primary)', fontWeight: 800 }}>
                <Bus size={15} color="var(--primary)" /> ECO {activeUnidad.eco}
              </span>
              <span
                className="aforo-chip"
                style={{
                  borderColor: activeIsACuenta ? 'rgba(245, 158, 11, 0.55)' : 'rgba(6, 182, 212, 0.55)',
                  background: activeIsACuenta ? 'rgba(245, 158, 11, 0.14)' : 'rgba(6, 182, 212, 0.14)',
                  color: activeIsACuenta ? '#f59e0b' : '#06b6d4',
                  fontWeight: 800,
                }}
              >
                {activeIsACuenta ? 'MODO: A CUENTA' : 'MODO: A AFORO'}
              </span>
              <span className="aforo-chip">
                <CreditCard size={14} color="var(--text-muted)" /> {activeUnidad.tarjetaId}
              </span>
              <span className="aforo-chip">
                <User size={14} color="var(--text-muted)" /> {activeOperador}
              </span>
              <span className="aforo-chip" style={{ borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                Monitoreó: <strong>{activeMonitoreadoPor || currentUserName}</strong>
              </span>
              <span className="aforo-chip">
                <Calendar size={14} color="var(--text-muted)" /> {activeFecha}
              </span>
              <span className="aforo-chip" style={{ color: 'var(--text-muted)' }}>
                {activeUnidad.tipo} · {activeUnidad.capacidad} lug.
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className={`mon-status-pill ${activeEstado}`}>
                {activeEstado === 'cerrado' ? <Lock size={12} /> : <Activity size={12} />}
                {activeFolio} · {activeEstado === 'cerrado' ? 'CERRADO' : 'EN CAPTURA'}
              </span>
              {activeEstado === 'cerrado' && (
                <button
                  className="mon-secondary-btn"
                  onClick={() => setActiveEstado('abierto')}
                  title="Reabrir hoja para editar"
                >
                  Reabrir
                </button>
              )}
            </div>
          </div>

          {activeIsACuenta ? (
            /* =================================================================
               MODO A CUENTA — TABLA SENCILLA DE COBROS (SIN MEDIA LUNA / SIN GASTOS / SIN SUELDO)
               ================================================================= */
            <div style={{ maxWidth: 680, margin: '0 auto' }}>
              <div className="balance-panel">
                <div style={{ marginBottom: '1.15rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--glass-border)' }}>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-main)' }}>
                    <Wallet size={20} color="#f59e0b" />
                    Tabla de Cobros — Unidad A Cuenta (ECO {activeUnidad.eco})
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Registra las vueltas realizadas, la cuenta (utilidad) que deja la unidad y los cobros de los rubros de Administración.
                  </p>
                </div>

                {/* 1. CANTIDAD DE VUELTAS + 2. CUENTA / UTILIDAD DE LA UNIDAD */}
                <div className="gastos-vertical-list">
                  <div className={`gasto-vertical-row ${hojaResumen.vueltasNum > 0 ? 'has-amount' : ''}`} style={{ gridTemplateColumns: '1fr 180px', borderLeft: '4px solid var(--primary)', background: 'rgba(59, 130, 246, 0.08)' }}>
                    <div>
                      <span className="gasto-row-label" style={{ fontSize: '0.95rem' }}>1. Cantidad de Vueltas</span>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Vueltas que dio la unidad en el turno (ej. 2, 2.5, 3)</div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      className="gasto-money-input"
                      style={{ paddingLeft: 10, fontSize: '1.15rem', borderColor: 'var(--primary)' }}
                      placeholder="0"
                      value={vueltasCuentaInput}
                      onChange={(e) => setVueltasCuentaInput(e.target.value)}
                      disabled={activeEstado === 'cerrado'}
                      autoFocus
                    />
                  </div>

                  <div className={`gasto-vertical-row ${hojaResumen.saldoNeto > 0 ? 'has-amount' : ''}`} style={{ gridTemplateColumns: '1fr 180px', borderLeft: '4px solid #10b981', background: 'rgba(16, 185, 129, 0.09)' }}>
                    <div>
                      <span className="gasto-row-label" style={{ fontSize: '0.95rem' }}>2. Cuenta / Utilidad de la Unidad</span>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Monto de cuenta que dejará la unidad</div>
                    </div>
                    <div className="gasto-money-input-wrap">
                      <span className="gasto-money-prefix">$</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="gasto-money-input"
                        style={{ fontSize: '1.15rem', borderColor: '#10b981', color: '#10b981' }}
                        placeholder="0"
                        value={cuentaUtilidadInput}
                        onChange={(e) => setCuentaUtilidadInput(e.target.value)}
                        disabled={activeEstado === 'cerrado'}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. TABLA DE COBROS QUE SE VAN A LOS RUBROS DE ADMINISTRACIÓN */}
                <div className="rubros-panel" style={{ marginTop: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="mon-field-label" style={{ margin: 0, color: '#a855f7', fontSize: '0.82rem' }}>
                      3. Cobros de Rubros de Administración (Se suman en Recaudación)
                    </span>
                    <strong style={{ color: '#c084fc', fontSize: '0.9rem' }}>
                      Total Rubros: {formatMoney(hojaResumen.totalRubros)}
                    </strong>
                  </div>
                  <p className="rubros-note">
                    Estos rubros se registran aquí y se sumarán a la cuenta de la unidad al momento de cobrar en <strong>Recaudación</strong>, alimentando automáticamente cada tabla en <strong>Administración</strong>.
                  </p>

                  <div className="gastos-vertical-list" style={{ marginBottom: 0 }}>
                    {RUBROS_ADMIN_LIST.map((r) => {
                      const val = rubros[r.key] || 0;
                      return (
                        <div key={r.key} className={`rubro-vertical-row ${val > 0 ? 'has-amount' : ''}`}>
                          <span className="gasto-row-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="rubro-dot" style={{ background: r.color }} />
                            {r.label}
                          </span>
                          <div className="gasto-money-input-wrap">
                            <span className="gasto-money-prefix">$</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="gasto-money-input"
                              placeholder="0"
                              value={val === 0 ? '' : val}
                              onChange={(e) => actualizarRubro(r.key, e.target.value)}
                              disabled={activeEstado === 'cerrado'}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RESUMEN DE CIERRE A CUENTA */}
                <div className="balance-summary-box">
                  <div className="balance-line">
                    <span>Vueltas Registradas</span>
                    <strong style={{ color: 'var(--primary)' }}>{hojaResumen.vueltasNum} vueltas</strong>
                  </div>
                  <div className="balance-line">
                    <span>Cuenta / Utilidad de la Unidad</span>
                    <strong style={{ color: '#10b981' }}>{formatMoney(hojaResumen.saldoNeto)}</strong>
                  </div>
                  <div className="balance-line">
                    <span>Rubros de Administración ({hojaResumen.rubrosConMonto} conceptos)</span>
                    <strong style={{ color: '#c084fc' }}>+{formatMoney(hojaResumen.totalRubros)}</strong>
                  </div>
                  <div className="balance-final-line">
                    <span>TOTAL A COBRAR EN RECAUDACIÓN</span>
                    <span style={{ color: '#10b981', fontSize: '1.35rem' }}>
                      {formatMoney(hojaResumen.saldoNeto + hojaResumen.totalRubros)}
                    </span>
                  </div>
                </div>

                {activeEstado === 'abierto' ? (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="mon-secondary-btn"
                      style={{ flex: 1, justifyContent: 'center', padding: '11px 14px' }}
                      onClick={() => guardarHoja(false)}
                    >
                      <Save size={16} /> Guardar Borrador
                    </button>
                    <button
                      type="button"
                      className="mon-primary-btn"
                      style={{ flex: 1.4, justifyContent: 'center', padding: '11px 16px' }}
                      onClick={() => guardarHoja(true)}
                    >
                      <Lock size={16} /> Cerrar Cuenta
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: '#10b981',
                      fontWeight: 800,
                      textAlign: 'center',
                      fontSize: '0.86rem',
                    }}
                  >
                    ✓ Cuenta cerrada y lista en Recaudación
                  </div>
                )}
              </div>
            </div>
          ) : (
          <div className="aforo-workspace">
            {/* COLUMNA IZQUIERDA: MEDIA LUNA DE PRECIOS DE PASAJEROS */}
            <div className="medialuna-panel">
              {/* SELECTOR DE DESTINO EN LA PARTE SUPERIOR */}
              <div className="mv-header-bar">
                <span className="mv-title-pill">
                  Media Vuelta #{mediasVueltas.length + 1}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div className="mv-dir-toggle" title="Selecciona el destino de esta media vuelta">
                    <button
                      type="button"
                      className={`mv-dir-btn ${currentDestino === 'Indios Verdes' ? 'active dest-iv' : ''}`}
                      onClick={() => setCurrentDestino('Indios Verdes')}
                      disabled={activeEstado === 'cerrado'}
                    >
                      <MapPin size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      Indios Verdes
                    </button>
                    <button
                      type="button"
                      className={`mv-dir-btn ${currentDestino === 'Nuevos Paseos' ? 'active dest-np' : ''}`}
                      onClick={() => setCurrentDestino('Nuevos Paseos')}
                      disabled={activeEstado === 'cerrado'}
                    >
                      <MapPin size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      Nuevos Paseos
                    </button>
                  </div>

                  <input
                    type="time"
                    className="mon-input-sm"
                    style={{ width: 98, padding: '5px 8px', fontSize: '0.8rem' }}
                    value={currentHora}
                    onChange={(e) => setCurrentHora(e.target.value)}
                    disabled={activeEstado === 'cerrado'}
                  />
                </div>
              </div>

              {/* MEDIA LUNA VISUAL INTERACTIVA */}
              <div className="medialuna-stage">
                <div className="medialuna-arc-bg" />

                {faresList.map((price, idx) => {
                  const pos = getMediaLunaPosition(idx, faresList.length);
                  const qty = currentCounts[String(price)] || 0;
                  const isSelected = selectedFare === price;
                  return (
                    <div
                      key={price}
                      role="button"
                      tabIndex={0}
                      className={`medialuna-node ${qty > 0 ? 'has-count' : ''} ${isSelected ? 'selected-fare' : ''}`}
                      style={pos}
                      onClick={() => selectFareInMediaLuna(price)}
                      title={`Seleccionar tarifa de $${price} para capturar o corregir pasajeros`}
                    >
                      <span className="medialuna-price">${price}</span>
                      <span className="medialuna-sub">{qty > 0 ? `${qty} pax` : 'elegir'}</span>

                      {qty > 0 && <span className="medialuna-count-badge">{qty}</span>}
                    </div>
                  );
                })}

                {/* CENTRO INTERACTIVO: CAPTURAR / MODIFICAR PASAJEROS DEL PRECIO ELEGIDO */}
                <div className="medialuna-center">
                  {selectedFare !== null ? (
                    <>
                      <div className="medialuna-selected-label">
                        Pasajeros de ${selectedFare}
                      </div>
                      <div className="medialuna-qty-controls">
                        <button
                          type="button"
                          className="medialuna-step-btn"
                          onClick={() => adjustSelectedFareQty(-1)}
                          disabled={activeEstado === 'cerrado' || selectedFareQty <= 0}
                          title="Restar 1 pasajero"
                        >
                          −
                        </button>
                        <input
                          ref={qtyInputRef}
                          type="number"
                          min="0"
                          max="999"
                          className="medialuna-qty-input"
                          value={selectedFareQty === 0 ? '' : selectedFareQty}
                          placeholder="0"
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                            setFareQuantity(selectedFare, isNaN(val) ? 0 : val);
                          }}
                          disabled={activeEstado === 'cerrado'}
                        />
                        <button
                          type="button"
                          className="medialuna-step-btn"
                          onClick={() => adjustSelectedFareQty(1)}
                          disabled={activeEstado === 'cerrado'}
                          title="Sumar 1 pasajero"
                        >
                          +
                        </button>
                      </div>
                      <div className="medialuna-center-subline">
                        Importe: {formatMoney(selectedFare * selectedFareQty)}
                      </div>
                    </>
                  ) : (
                    <div className="medialuna-center-hint">
                      Selecciona un precio en la media luna para ingresar cuántos pasajeros son
                    </div>
                  )}
                </div>
              </div>

              {/* RESUMEN EN VIVO DE LA MEDIA VUELTA ACTUAL */}
              <div className="mv-live-summary-bar">
                <span>
                  Destino: <strong>{currentDestino}</strong> · Total:{' '}
                  <strong>{currentMvTotals.pax} PAX</strong>
                </span>
                <strong style={{ color: '#10b981', fontSize: '1.05rem' }}>
                  {formatMoney(currentMvTotals.money)}
                </strong>
              </div>

              {/* DESGLOSE CLICABLE PARA CORREGIR CUALQUIER PRECIO AL INSTANTE */}
              <div className="mv-breakdown-chips">
                {Object.keys(currentCounts).length === 0 && currentCortesias.length === 0 ? (
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Elige una tarifa arriba y escribe la cantidad de pasajeros en el centro
                  </span>
                ) : (
                  <>
                    {Object.entries(currentCounts)
                      .sort((a, b) => Number(a[0]) - Number(b[0]))
                      .map(([priceStr, qty]) => {
                        const pNum = Number(priceStr);
                        return (
                          <button
                            key={priceStr}
                            type="button"
                            className={`mv-fare-chip ${selectedFare === pNum ? 'active' : ''}`}
                            onClick={() => selectFareInMediaLuna(pNum)}
                            title="Clic para modificar la cantidad de pasajeros de esta tarifa"
                          >
                            {qty} × ${priceStr} = {formatMoney(pNum * qty)}
                          </button>
                        );
                      })}
                    {currentCortesias.map((nombre, idx) => (
                      <span
                        key={`cort_${idx}`}
                        className="mv-fare-chip"
                        style={{ background: 'rgba(245, 158, 11, 0.14)', borderColor: 'rgba(245, 158, 11, 0.45)', color: '#f59e0b' }}
                      >
                        Cortesía ($0): {nombre}
                        {activeEstado === 'abierto' && (
                          <button
                            type="button"
                            onClick={() => removeCortesia(idx)}
                            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: 900, padding: '0 2px', marginLeft: 2 }}
                            title="Quitar cortesía"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </>
                )}
              </div>

              {/* AGREGAR TARIFA PERSONALIZADA RÁPIDA + CORTESÍA ($0) + BOTONES DE MEDIA VUELTA */}
              {activeEstado === 'abierto' && (
                <>
                  <div className="mv-custom-fare-row">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className="mon-input-sm"
                      placeholder="Otra tarifa ($)... ej. 22"
                      value={customFareInput}
                      onChange={(e) => setCustomFareInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddCustomFare()}
                    />
                    <button type="button" className="mon-secondary-btn" onClick={handleAddCustomFare}>
                      <Plus size={14} /> Tarifa
                    </button>
                  </div>

                  {/* CORTESÍA ($0) — REGISTRO DEL NOMBRE DE LA PERSONA QUE VIAJA */}
                  <div className="mv-custom-fare-row">
                    <input
                      type="text"
                      className="mon-input-sm"
                      placeholder="Cortesía ($0) — Nombre de quien viaja..."
                      value={cortesiaNombreInput}
                      onChange={(e) => setCortesiaNombreInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddCortesia()}
                    />
                    <button
                      type="button"
                      className="mon-secondary-btn"
                      onClick={handleAddCortesia}
                      disabled={!cortesiaNombreInput.trim()}
                      style={{ borderColor: 'rgba(245, 158, 11, 0.45)', color: '#f59e0b' }}
                    >
                      <Plus size={14} /> Cortesía ($0)
                    </button>
                  </div>

                  <div className="mv-actions-row">
                    <button
                      type="button"
                      className="mon-secondary-btn"
                      onClick={() => {
                        setCurrentCounts({});
                        setCurrentCortesias([]);
                      }}
                      disabled={currentMvTotals.pax === 0}
                    >
                      <RotateCcw size={15} /> Limpiar
                    </button>
                    <button
                      type="button"
                      className="mon-primary-btn"
                      style={{ flex: 1, justifyContent: 'center', opacity: currentMvTotals.pax === 0 ? 0.55 : 1 }}
                      onClick={agregarMediaVuelta}
                      disabled={currentMvTotals.pax === 0}
                    >
                      <Plus size={18} />
                      Agregar MV #{mediasVueltas.length + 1} → {currentDestino} ({formatMoney(currentMvTotals.money)})
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* COLUMNA DERECHA: MEDIAS VUELTAS GUARDADAS + BALANCE VERTICAL */}
            <div className="aforo-right-col">
              {/* ARRIBA: MEDIAS VUELTAS VISUALES */}
              <div className="mon-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-main)' }}>
                    <Receipt size={18} color="var(--primary)" />
                    Medias Vueltas Registradas ({mediasVueltas.length})
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    {(mediasVueltas.length / 2).toFixed(1)} vueltas completas
                  </span>
                </div>

                {mediasVueltas.length === 0 ? (
                  <div
                    style={{
                      padding: '1.75rem 1rem',
                      textAlign: 'center',
                      borderRadius: 10,
                      border: '1px dashed var(--glass-border)',
                      color: 'var(--text-muted)',
                      fontSize: '0.84rem',
                    }}
                  >
                    Selecciona el destino (<strong>Indios Verdes</strong> o <strong>Nuevos Paseos</strong>), captura los pasajeros en la <strong>Media Luna</strong> y presiona <strong>Agregar MV</strong>.
                  </div>
                ) : (
                  <div className="vueltas-list">
                    {mediasVueltas.map((mv) => {
                      const isNP = mv.destino === 'Nuevos Paseos';
                      return (
                        <div key={mv.id} className={`vuelta-card ${isNP ? 'regreso' : ''}`}>
                          <div className="vuelta-left">
                            <div className="vuelta-top-line">
                              <span className="vuelta-num">MV #{mv.numero}</span>
                              <span className={`vuelta-dir-tag ${isNP ? 'regreso' : ''}`}>
                                {mv.destino}
                              </span>
                              <span className="vuelta-time">{mv.hora} hrs</span>
                            </div>
                            <div className="vuelta-fares-inline">
                              {Object.entries(mv.conteoPorTarifa)
                                .sort((a, b) => Number(a[0]) - Number(b[0]))
                                .map(([priceStr, qty]) => (
                                  <span key={priceStr} className="vuelta-fare-mini">
                                    {qty}×${priceStr}
                                  </span>
                                ))}
                              {(mv.cortesias || []).map((nombre, cIdx) => (
                                <span
                                  key={`mvc_${cIdx}`}
                                  className="vuelta-fare-mini"
                                  style={{ background: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b' }}
                                >
                                  Cortesía ($0): {nombre}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="vuelta-right">
                            <div className="vuelta-totals">
                              <div className="vuelta-money">{formatMoney(mv.subtotal)}</div>
                              <div className="vuelta-pax">{mv.totalPax} PAX</div>
                            </div>
                            {activeEstado === 'abierto' && (
                              <button
                                type="button"
                                className="icon-danger-btn"
                                onClick={() => eliminarMediaVuelta(mv.id)}
                                title="Eliminar media vuelta"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="vueltas-footer-bar">
                  <span style={{ color: 'var(--text-muted)' }}>
                    Total Pasajeros: <strong style={{ color: 'var(--text-main)' }}>{hojaResumen.totalPax} PAX</strong>
                  </span>
                  <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#10b981' }}>
                    Bruto: {formatMoney(hojaResumen.ingresoBruto)}
                  </span>
                </div>
              </div>

              {/* ABAJO: BALANCE CON TODOS LOS GASTOS VERTICALES Y VISUALES */}
              <div className="balance-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-main)' }}>
                    <Wallet size={18} color="#f59e0b" />
                    Balance: Gastos, Sueldo del Operador y Cierre
                  </h3>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#ef4444' }}>
                    Gastos: -{formatMoney(hojaResumen.totalGastos)}
                  </span>
                </div>

                {/* LISTA VERTICAL VISUAL DE TODOS LOS GASTOS */}
                <div className="gastos-vertical-list">
                  {gastos.map((g) => (
                    <div key={g.id} className={`gasto-vertical-row ${g.monto > 0 ? 'has-amount' : ''}`}>
                      <span className="gasto-row-label">{g.concepto}</span>
                      <div className="gasto-money-input-wrap">
                        <span className="gasto-money-prefix">$</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="gasto-money-input"
                          placeholder="0"
                          value={g.monto === 0 ? '' : g.monto}
                          onChange={(e) => actualizarMontoGasto(g.id, e.target.value)}
                          disabled={activeEstado === 'cerrado'}
                        />
                      </div>
                      <div style={{ width: 26, display: 'flex', justifyContent: 'center' }}>
                        {!g.esFijo && activeEstado === 'abierto' && (
                          <button
                            type="button"
                            className="icon-danger-btn"
                            onClick={() => eliminarGastoExtra(g.id)}
                            title="Quitar concepto extra"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {activeEstado === 'abierto' && (
                    <div className="gasto-extra-add-row">
                      <input
                        type="text"
                        className="mon-input-sm"
                        placeholder="Agregar otro concepto de gasto (opcional)..."
                        value={extraGastoNombre}
                        onChange={(e) => setExtraGastoNombre(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && agregarConceptoExtraGasto()}
                      />
                      <button
                        type="button"
                        className="mon-secondary-btn"
                        onClick={agregarConceptoExtraGasto}
                        disabled={!extraGastoNombre.trim()}
                      >
                        <Plus size={14} /> Concepto
                      </button>
                    </div>
                  )}
                </div>

                {/* SUELDO DEL OPERADOR */}
                <div className="sueldo-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="mon-field-label" style={{ margin: 0, color: '#3b82f6' }}>
                      Sueldo del Operador
                    </span>
                    <div className="mv-dir-toggle">
                      <button
                        type="button"
                        className={`mv-dir-btn ${sueldoModo === 'fijo' ? 'active' : ''}`}
                        onClick={() => setSueldoModo('fijo')}
                        disabled={activeEstado === 'cerrado'}
                      >
                        Monto $
                      </button>
                      <button
                        type="button"
                        className={`mv-dir-btn ${sueldoModo === 'porcentaje' ? 'active' : ''}`}
                        onClick={() => setSueldoModo('porcentaje')}
                        disabled={activeEstado === 'cerrado'}
                      >
                        % Bruto
                      </button>
                    </div>
                  </div>
                  <div className="sueldo-row">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="mon-input-sm"
                      style={{ maxWidth: 160 }}
                      placeholder={sueldoModo === 'fijo' ? 'Ej. 500' : 'Ej. 20'}
                      value={sueldoValor}
                      onChange={(e) => setSueldoValor(e.target.value)}
                      disabled={activeEstado === 'cerrado'}
                    />
                    <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      Sueldo a pagar:{' '}
                      <strong style={{ color: '#3b82f6' }}>{formatMoney(hojaResumen.sueldoCalculado)}</strong>
                    </span>
                  </div>
                </div>

                {/* BONOS DEL OPERADOR */}
                <div className="bonos-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="mon-field-label" style={{ margin: 0, color: '#10b981' }}>
                      Bonos
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Bono adicional al operador
                    </span>
                  </div>
                  <div className="sueldo-row">
                    <div className="gasto-money-input-wrap" style={{ maxWidth: 160, width: '100%' }}>
                      <span className="gasto-money-prefix">$</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="gasto-money-input"
                        placeholder="0"
                        value={bonosValor === '0' ? '' : bonosValor}
                        onChange={(e) => setBonosValor(e.target.value)}
                        disabled={activeEstado === 'cerrado'}
                      />
                    </div>
                    <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      Bonos:{' '}
                      <strong style={{ color: '#10b981' }}>{formatMoney(hojaResumen.bonosNum)}</strong>
                    </span>
                  </div>
                </div>

                {/* RESUMEN FINANCIERO FINAL DE MONITOREO */}
                <div className="balance-summary-box">
                  <div className="balance-line">
                    <span>Ingreso Bruto ({mediasVueltas.length} medias vueltas · {hojaResumen.totalPax} PAX)</span>
                    <strong style={{ color: '#10b981' }}>+{formatMoney(hojaResumen.ingresoBruto)}</strong>
                  </div>
                  <div className="balance-line">
                    <span>Total Gastos ({hojaResumen.gastosConMonto} con importe)</span>
                    <strong style={{ color: '#ef4444' }}>-{formatMoney(hojaResumen.totalGastos)}</strong>
                  </div>
                  <div className="balance-line">
                    <span>
                      Sueldo del Operador ({sueldoModo === 'porcentaje' ? `${sueldoValor || 0}%` : 'Fijo'})
                    </span>
                    <strong style={{ color: '#f59e0b' }}>-{formatMoney(hojaResumen.sueldoCalculado)}</strong>
                  </div>
                  <div className="balance-line">
                    <span>Bonos del Operador</span>
                    <strong style={{ color: '#f59e0b' }}>-{formatMoney(hojaResumen.bonosNum)}</strong>
                  </div>
                  <div className="balance-final-line">
                    <span>UTILIDAD</span>
                    <span style={{ color: hojaResumen.saldoNeto >= 0 ? '#10b981' : '#ef4444', fontSize: '1.35rem' }}>
                      {formatMoney(hojaResumen.saldoNeto)}
                    </span>
                  </div>
                </div>

                {/* 8 RUBROS ADMINISTRATIVOS (SOLO REGISTRO — NO SE DESCUENTAN AQUÍ, SE SUMAN EN RECAUDACIÓN) */}
                <div className="rubros-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="mon-field-label" style={{ margin: 0, color: '#a855f7', fontSize: '0.8rem' }}>
                      Rubros a Cuenta (Solo Registro · Recaudación)
                    </span>
                    <strong style={{ color: '#c084fc', fontSize: '0.88rem' }}>
                      Total Rubros: {formatMoney(hojaResumen.totalRubros)}
                    </strong>
                  </div>
                  <p className="rubros-note">
                    Estos rubros <strong>no se descuentan en Monitoreo</strong>; solo se registran aquí y se sumarán al efectivo que entregará el operador en <strong>Recaudación</strong> (alimentando sus tablas en <strong>Administración</strong>).
                  </p>

                  <div className="gastos-vertical-list" style={{ marginBottom: 0 }}>
                    {RUBROS_ADMIN_LIST.map((r) => {
                      const val = rubros[r.key] || 0;
                      return (
                        <div key={r.key} className={`rubro-vertical-row ${val > 0 ? 'has-amount' : ''}`}>
                          <span className="gasto-row-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="rubro-dot" style={{ background: r.color }} />
                            {r.label}
                          </span>
                          <div className="gasto-money-input-wrap">
                            <span className="gasto-money-prefix">$</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="gasto-money-input"
                              placeholder="0"
                              value={val === 0 ? '' : val}
                              onChange={(e) => actualizarRubro(r.key, e.target.value)}
                              disabled={activeEstado === 'cerrado'}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* BOTONES DE GUARDAR / CERRAR AFORO */}
                {activeEstado === 'abierto' ? (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="mon-secondary-btn"
                      style={{ flex: 1, justifyContent: 'center', padding: '11px 14px' }}
                      onClick={() => guardarHoja(false)}
                    >
                      <Save size={16} /> Guardar Borrador
                    </button>
                    <button
                      type="button"
                      className="mon-primary-btn"
                      style={{ flex: 1.4, justifyContent: 'center', padding: '11px 16px' }}
                      onClick={() => guardarHoja(true)}
                    >
                      <Lock size={16} /> Cerrar Aforo
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: '#10b981',
                      fontWeight: 800,
                      textAlign: 'center',
                      fontSize: '0.86rem',
                    }}
                  >
                    ✓ Aforo cerrado y guardado en la bandeja principal
                  </div>
                )}
              </div>
            </div>
          </div>
          )}
        </>
      )}
    </div>
  );
};
