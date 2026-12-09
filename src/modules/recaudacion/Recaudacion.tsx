import { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle,
  Clock,
  RefreshCw,
  Trash2,
  Eye,
  Search,
  DollarSign,
  Layers,
  Calendar,
} from 'lucide-react';
import {
  RUBROS_ADMIN_LIST,
  loadAforosRaw,
  loadCuentasRecaudadas,
  registrarCuentaRecaudada,
  revertirCuentaRecaudada,
  normalizeRubros,
  sumRubros,
  getCurrentBdmUserName,
  resolveModalidadLabel,
  matchesDateRange,
  type CuentaRecaudada,
  type RubrosMap,
} from '../../lib/aforoRubrosStore';

function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const Recaudacion = () => {
  const [aforosPendientes, setAforosPendientes] = useState<any[]>([]);
  const [cuentasCobradas, setCuentasCobradas] = useState<CuentaRecaudada[]>([]);
  const [selectedAforoCobro, setSelectedAforoCobro] = useState<any | null>(null);
  const [cobroRubros, setCobroRubros] = useState<RubrosMap>(normalizeRubros());
  const [cuentaDetalleModal, setCuentaDetalleModal] = useState<CuentaRecaudada | null>(null);
  const [searchCuentas, setSearchCuentas] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [currentUserName, setCurrentUserName] = useState<string>('Usuario BDM');

  useEffect(() => {
    getCurrentBdmUserName().then(setCurrentUserName);
    refreshCuentasData();
  }, []);

  const refreshCuentasData = () => {
    const allAforos = loadAforosRaw();
    setAforosPendientes(allAforos.filter((a) => a.estado === 'cerrado' && !a.recaudado));
    setCuentasCobradas(loadCuentasRecaudadas());
  };

  const abrirPanelCobro = (aforo: any) => {
    setSelectedAforoCobro(aforo);
    setCobroRubros(normalizeRubros(aforo.rubros));
  };

  const confirmarCobroCuenta = () => {
    if (!selectedAforoCobro) return;
    const rubrosClean = normalizeRubros(cobroRubros);
    const totalRubros = sumRubros(rubrosClean);
    const saldoNetoAforo = Number(selectedAforoCobro.saldoNeto) || 0;
    const efectivoTotalEntregar = saldoNetoAforo + totalRubros;

    const now = new Date();
    const folioCuenta = `REC-${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(100 + Math.random() * 900)}`;

    const modalidadLabel = resolveModalidadLabel(
      selectedAforoCobro.unidad?.modalidad,
      selectedAforoCobro.vueltasCuenta !== undefined
    );

    const nuevaCuenta: CuentaRecaudada = {
      id: `rec_${Date.now()}`,
      folioCuenta,
      aforoId: selectedAforoCobro.id,
      aforoFolio: selectedAforoCobro.folio,
      fechaAforo: selectedAforoCobro.fecha,
      fechaRecaudacion: now.toISOString(),
      eco: selectedAforoCobro.unidad?.eco || '--',
      tarjetaId: selectedAforoCobro.unidad?.tarjetaId || '--',
      modalidad: modalidadLabel,
      operador: selectedAforoCobro.operador || 'Sin operador',
      monitoreadoPor: selectedAforoCobro.monitoreadoPor || 'Sin registro',
      recaudadoPor: currentUserName,
      totalPax: Number(selectedAforoCobro.totalPax) || 0,
      mediasVueltasCount: Array.isArray(selectedAforoCobro.mediasVueltas) ? selectedAforoCobro.mediasVueltas.length : 0,
      ingresoBruto: Number(selectedAforoCobro.ingresoBruto) || 0,
      totalGastos: Number(selectedAforoCobro.totalGastos) || 0,
      sueldoOperador: Number(selectedAforoCobro.sueldoCalculado) || 0,
      bonosOperador: Number(selectedAforoCobro.bonos) || 0,
      saldoNetoAforo,
      rubros: rubrosClean,
      totalRubros,
      efectivoTotalEntregar,
    };

    registrarCuentaRecaudada(nuevaCuenta);
    setSelectedAforoCobro(null);
    refreshCuentasData();
  };

  const handleRevertirCuenta = (c: CuentaRecaudada) => {
    if (!window.confirm(`¿Revertir el cobro ${c.folioCuenta} (ECO ${c.eco})? Volverá a pendientes y se quitarán sus rubros de Administración.`)) return;
    revertirCuentaRecaudada(c.id);
    refreshCuentasData();
  };

  const formatMoney = (v: number) =>
    `$${(Number(v) || 0).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

  const pendientesFiltrados = useMemo(() => {
    const q = searchCuentas.trim().toLowerCase();
    return aforosPendientes.filter((a) => {
      if (!matchesDateRange(a.fecha, fechaDesde, fechaHasta)) return false;
      if (!q) return true;
      return (
        String(a.unidad?.eco || '').toLowerCase().includes(q) ||
        String(a.folio || '').toLowerCase().includes(q) ||
        String(a.operador || '').toLowerCase().includes(q) ||
        String(a.monitoreadoPor || '').toLowerCase().includes(q)
      );
    });
  }, [aforosPendientes, searchCuentas, fechaDesde, fechaHasta]);

  const cobradasFiltradas = useMemo(() => {
    const q = searchCuentas.trim().toLowerCase();
    return cuentasCobradas.filter((c) => {
      if (
        (fechaDesde || fechaHasta) &&
        !matchesDateRange(c.fechaRecaudacion, fechaDesde, fechaHasta) &&
        !matchesDateRange(c.fechaAforo, fechaDesde, fechaHasta)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.eco.toLowerCase().includes(q) ||
        c.folioCuenta.toLowerCase().includes(q) ||
        c.aforoFolio.toLowerCase().includes(q) ||
        c.operador.toLowerCase().includes(q) ||
        (c.monitoreadoPor || '').toLowerCase().includes(q) ||
        (c.recaudadoPor || '').toLowerCase().includes(q)
      );
    });
  }, [cuentasCobradas, searchCuentas, fechaDesde, fechaHasta]);

  const totalesRubrosCobradas = useMemo(() => {
    const byRubro: Record<string, number> = {};
    RUBROS_ADMIN_LIST.forEach((r) => {
      byRubro[r.key] = 0;
    });
    let totalUtilidad = 0;
    let totalEfectivoCaja = 0;
    cobradasFiltradas.forEach((c) => {
      totalUtilidad += Number(c.saldoNetoAforo) || 0;
      totalEfectivoCaja += Number(c.efectivoTotalEntregar) || 0;
      RUBROS_ADMIN_LIST.forEach((r) => {
        byRubro[r.key] += Number(c.rubros?.[r.key]) || 0;
      });
    });
    return { totalUtilidad, totalEfectivoCaja, byRubro };
  }, [cobradasFiltradas]);

  const renderModalidadBadge = (mod: 'A Cuenta' | 'A Aforo') => {
    const isCuenta = mod === 'A Cuenta';
    return (
      <span
        style={{
          fontSize: '0.72rem',
          fontWeight: 800,
          padding: '3px 9px',
          borderRadius: 99,
          whiteSpace: 'nowrap',
          background: isCuenta ? 'rgba(245, 158, 11, 0.16)' : 'rgba(6, 182, 212, 0.16)',
          color: isCuenta ? '#f59e0b' : '#06b6d4',
        }}
      >
        {mod}
      </span>
    );
  };

  return (
    <div className="animate-fade-in" style={{ padding: '1.75rem 2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* CABECERA + BUSCADOR + FILTRO DE FECHA */}
      <div className="topbar" style={{ marginBottom: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>Recaudación de Cuentas y Rubros</h1>
          <p className="page-subtitle" style={{ margin: '4px 0 0' }}>
            Cobra las cuentas cerradas desde Monitoreo, suma los rubros de la empresa y alimenta Administración.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Buscar ECO, folio u operador..."
              value={searchCuentas}
              onChange={(e) => setSearchCuentas(e.target.value)}
              style={{ padding: '9px 12px 9px 34px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'var(--surface-color)', color: 'var(--text-main)', width: 225 }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--surface-color)', border: '1px solid var(--glass-border)', borderRadius: 8, padding: '7px 10px' }}>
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
            onClick={() => {
              const hoy = getTodayISO();
              setFechaDesde(hoy);
              setFechaHasta(hoy);
            }}
            style={{ padding: '8px 11px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'var(--surface-color)', color: 'var(--text-main)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
          >
            Hoy
          </button>
          {(fechaDesde || fechaHasta) && (
            <button
              type="button"
              onClick={() => {
                setFechaDesde('');
                setFechaHasta('');
              }}
              style={{ padding: '8px 11px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
            >
              Todas
            </button>
          )}
          <button
            onClick={refreshCuentasData}
            style={{ padding: '9px 11px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'var(--surface-color)', color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            title="Refrescar"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* PANEL DE COBRO ACTIVO */}
      {selectedAforoCobro && (() => {
        const totalRubrosActual = sumRubros(cobroRubros);
        const saldoNetoAforo = Number(selectedAforoCobro.saldoNeto) || 0;
        const efectivoTotal = saldoNetoAforo + totalRubrosActual;
        const modLabel = resolveModalidadLabel(
          selectedAforoCobro.unidad?.modalidad,
          selectedAforoCobro.vueltasCuenta !== undefined
        );

        return (
          <div className="glass-panel" style={{ padding: '1.5rem', border: '1.5px solid #10b981', background: 'rgba(16, 185, 129, 0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: '1.1rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--glass-border)' }}>
              <div>
                <h2 style={{ margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <DollarSign size={22} color="#10b981" />
                  Cobro de Cuenta — ECO {selectedAforoCobro.unidad?.eco} ({selectedAforoCobro.folio})
                  {renderModalidadBadge(modLabel)}
                </h2>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Operador: <strong>{selectedAforoCobro.operador}</strong> · Fecha: {selectedAforoCobro.fecha} ·{' '}
                  {selectedAforoCobro.vueltasCuenta !== undefined
                    ? `${selectedAforoCobro.vueltasCuenta} vueltas`
                    : `${selectedAforoCobro.totalPax} PAX`}
                </span>
              </div>
              <button
                onClick={() => setSelectedAforoCobro(null)}
                style={{ background: 'transparent', border: '1px solid var(--glass-border)', color: 'var(--text-muted)', padding: '6px 12px', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}
              >
                Cancelar
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
              {/* Izquierda: Rubros registrados en Monitoreo */}
              <div style={{ background: 'var(--surface-color)', border: '1px solid var(--glass-border)', borderRadius: 12, padding: '1rem 1.15rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong style={{ color: '#c084fc', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Layers size={15} /> Rubros Registrados en Monitoreo (Se suman)
                  </strong>
                  <strong style={{ color: '#c084fc' }}>+{formatMoney(totalRubrosActual)}</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {RUBROS_ADMIN_LIST.map((r) => {
                    const val = cobroRubros[r.key] || 0;
                    return (
                      <div
                        key={r.key}
                        style={{
                          display: 'grid', gridTemplateColumns: '1fr 125px', alignItems: 'center', gap: 8,
                          padding: '6px 10px', borderRadius: 8,
                          background: val > 0 ? 'rgba(139, 92, 246, 0.12)' : 'rgba(148,163,184,0.05)',
                          border: `1px solid ${val > 0 ? 'rgba(139, 92, 246, 0.4)' : 'var(--glass-border)'}`,
                        }}
                      >
                        <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)' }}>{r.label}</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={val === 0 ? '' : val}
                          placeholder="0"
                          onChange={(e) => {
                            const num = e.target.value === '' ? 0 : Math.max(0, parseFloat(e.target.value) || 0);
                            setCobroRubros((prev) => ({ ...prev, [r.key]: num }));
                          }}
                          style={{
                            width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--glass-border)',
                            background: 'var(--bg-color)', color: 'var(--text-main)', fontWeight: 800, textAlign: 'right',
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Derecha: Resumen Final */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', background: 'var(--surface-color)', border: '1px solid var(--glass-border)', borderRadius: 12, padding: '1.15rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <strong style={{ color: 'var(--text-main)', fontSize: '0.95rem' }}>Resumen de Cuenta a Cobrar</strong>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    <span>Ingreso Bruto / Cuenta:</span>
                    <strong style={{ color: 'var(--text-main)' }}>{formatMoney(selectedAforoCobro.ingresoBruto)}</strong>
                  </div>
                  {modLabel === 'A Aforo' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                      <span>Gastos + Sueldo + Bonos (Monitoreo):</span>
                      <strong style={{ color: '#ef4444' }}>
                        -{formatMoney((selectedAforoCobro.totalGastos || 0) + (selectedAforoCobro.sueldoCalculado || 0) + (selectedAforoCobro.bonos || 0))}
                      </strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.95rem', paddingTop: 8, borderTop: '1px solid var(--glass-border)' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>Utilidad de la Unidad:</span>
                    <strong style={{ color: '#10b981' }}>{formatMoney(saldoNetoAforo)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.95rem' }}>
                    <span style={{ fontWeight: 700, color: '#c084fc' }}>+ Total Rubros (8 conceptos):</span>
                    <strong style={{ color: '#c084fc' }}>+{formatMoney(totalRubrosActual)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 10, background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.45)', marginTop: 4 }}>
                    <span style={{ fontWeight: 900, color: 'var(--text-main)', fontSize: '0.95rem' }}>TOTAL A ENTREGAR (UTILIDAD + RUBROS)</span>
                    <span style={{ fontWeight: 900, color: '#10b981', fontSize: '1.55rem' }}>{formatMoney(efectivoTotal)}</span>
                  </div>
                </div>

                <button
                  onClick={confirmarCobroCuenta}
                  style={{
                    width: '100%', padding: '13px 18px', borderRadius: 10, border: 'none',
                    background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff',
                    fontWeight: 800, fontSize: '0.96rem', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8,
                    boxShadow: '0 6px 18px rgba(16,185,129,0.32)',
                  }}
                >
                  <CheckCircle size={18} /> Confirmar Cobro y Enviar a Administración
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TABLA 1: CUENTAS PENDIENTES DE COBRO */}
      <div className="glass-panel" style={{ padding: '1.35rem 1.5rem' }}>
        <h3 style={{ margin: '0 0 1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Clock size={18} color="#f59e0b" />
          Cuentas Pendientes de Cobro desde Monitoreo ({pendientesFiltrados.length})
        </h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '10px' }}>Folio / Fecha</th>
                <th style={{ padding: '10px' }}>ECO</th>
                <th style={{ padding: '10px' }}>Modalidad</th>
                <th style={{ padding: '10px' }}>Operador</th>
                <th style={{ padding: '10px' }}>Monitoreó</th>
                <th style={{ padding: '10px' }}>Utilidad</th>
                <th style={{ padding: '10px' }}>+ Rubros</th>
                <th style={{ padding: '10px' }}>Total a Entregar</th>
                <th style={{ padding: '10px', textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {pendientesFiltrados.map((af) => {
                const totRub = sumRubros(af.rubros);
                const totalEfectivo = (Number(af.saldoNeto) || 0) + totRub;
                const modLabel = resolveModalidadLabel(af.unidad?.modalidad, af.vueltasCuenta !== undefined);
                return (
                  <tr key={af.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <td style={{ padding: '10px' }}>
                      <strong>{af.folio}</strong>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{af.fecha}</div>
                    </td>
                    <td style={{ padding: '10px', fontWeight: 800, color: 'var(--primary)' }}>ECO {af.unidad?.eco}</td>
                    <td style={{ padding: '10px' }}>{renderModalidadBadge(modLabel)}</td>
                    <td style={{ padding: '10px' }}>{af.operador}</td>
                    <td style={{ padding: '10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {af.monitoreadoPor || 'Sin registro'}
                    </td>
                    <td style={{ padding: '10px', fontWeight: 700, color: '#10b981' }}>{formatMoney(af.saldoNeto)}</td>
                    <td style={{ padding: '10px', fontWeight: 800, color: '#c084fc' }}>+{formatMoney(totRub)}</td>
                    <td style={{ padding: '10px', fontWeight: 900, color: '#3b82f6', fontSize: '0.96rem' }}>
                      {formatMoney(totalEfectivo)}
                    </td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>
                      <button
                        onClick={() => abrirPanelCobro(af)}
                        style={{
                          background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', border: 'none',
                          padding: '7px 14px', borderRadius: 8, fontWeight: 800, cursor: 'pointer', fontSize: '0.82rem'
                        }}
                      >
                        Cobrar Cuenta
                      </button>
                    </td>
                  </tr>
                );
              })}
              {pendientesFiltrados.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '1.75rem', color: 'var(--text-muted)' }}>
                    No hay cuentas cerradas pendientes de cobro{(fechaDesde || fechaHasta) ? ' en el rango seleccionado' : ''}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* TABLA 2: CUENTAS COBRADAS + TOTAL DE CADA RUBRO ARRIBA */}
      <div className="glass-panel" style={{ padding: '1.35rem 1.5rem' }}>
        <h3 style={{ margin: '0 0 1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle size={18} color="#10b981" />
          Cuentas Cobradas ({cobradasFiltradas.length})
        </h3>

        {/* TOTAL DE CADA RUBRO DE TODAS LAS CUENTAS COBRADAS */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
            gap: 8,
            marginBottom: '1.15rem',
            padding: '10px',
            borderRadius: 12,
            background: 'rgba(148, 163, 184, 0.06)',
            border: '1px solid var(--glass-border)',
          }}
        >
          <div
            style={{
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              borderRadius: 9,
              padding: '8px 10px',
            }}
          >
            <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', color: '#10b981' }}>
              Utilidad (Unidades)
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#10b981', marginTop: 2 }}>
              {formatMoney(totalesRubrosCobradas.totalUtilidad)}
            </div>
          </div>

          <div
            style={{
              background: 'rgba(59, 130, 246, 0.12)',
              border: '1px solid rgba(59, 130, 246, 0.4)',
              borderRadius: 9,
              padding: '8px 10px',
            }}
          >
            <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', color: '#3b82f6' }}>
              Total Recaudado
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#3b82f6', marginTop: 2 }}>
              {formatMoney(totalesRubrosCobradas.totalEfectivoCaja)}
            </div>
          </div>

          {RUBROS_ADMIN_LIST.map((r) => (
            <div
              key={r.key}
              style={{
                background: 'var(--surface-color)',
                border: '1px solid var(--glass-border)',
                borderLeft: `3px solid ${r.color}`,
                borderRadius: 9,
                padding: '8px 10px',
              }}
            >
              <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {r.label}
              </div>
              <div style={{ fontSize: '1.02rem', fontWeight: 900, color: r.color, marginTop: 2 }}>
                {formatMoney(totalesRubrosCobradas.byRubro[r.key] || 0)}
              </div>
            </div>
          ))}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '10px' }}>Folio Cuenta</th>
                <th style={{ padding: '10px' }}>Fecha Cobro</th>
                <th style={{ padding: '10px' }}>ECO</th>
                <th style={{ padding: '10px' }}>Modalidad</th>
                <th style={{ padding: '10px' }}>Operador</th>
                <th style={{ padding: '10px' }}>Monitoreó / Recaudó</th>
                <th style={{ padding: '10px' }}>Utilidad</th>
                <th style={{ padding: '10px' }}>+ Rubros</th>
                <th style={{ padding: '10px' }}>Total Entregado</th>
                <th style={{ padding: '10px', textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cobradasFiltradas.map((c) => {
                const modLabel = resolveModalidadLabel(c.modalidad, c.mediasVueltasCount === 0 && c.totalPax === 0);
                return (
                  <tr key={c.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <td style={{ padding: '10px' }}>
                      <strong>{c.folioCuenta}</strong>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Aforo: {c.aforoFolio}</div>
                    </td>
                    <td style={{ padding: '10px', color: 'var(--text-muted)' }}>{new Date(c.fechaRecaudacion).toLocaleString()}</td>
                    <td style={{ padding: '10px', fontWeight: 800, color: 'var(--primary)' }}>ECO {c.eco}</td>
                    <td style={{ padding: '10px' }}>{renderModalidadBadge(modLabel)}</td>
                    <td style={{ padding: '10px' }}>{c.operador}</td>
                    <td style={{ padding: '10px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      <div>Mon: <strong style={{ color: 'var(--text-main)' }}>{c.monitoreadoPor || 'Sin registro'}</strong></div>
                      <div>Rec: <strong style={{ color: '#10b981' }}>{c.recaudadoPor || 'Sin registro'}</strong></div>
                    </td>
                    <td style={{ padding: '10px', fontWeight: 800, color: '#10b981' }}>{formatMoney(c.saldoNetoAforo)}</td>
                    <td style={{ padding: '10px', fontWeight: 800, color: '#c084fc' }}>+{formatMoney(c.totalRubros)}</td>
                    <td style={{ padding: '10px', fontWeight: 900, color: '#3b82f6', fontSize: '0.96rem' }}>
                      {formatMoney(c.efectivoTotalEntregar)}
                    </td>
                    <td style={{ padding: '10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        onClick={() => setCuentaDetalleModal(c)}
                        title="Ver desglose de rubros"
                        style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.3)', padding: '6px 9px', borderRadius: 7, color: 'var(--primary)', cursor: 'pointer', marginRight: 6 }}
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        onClick={() => handleRevertirCuenta(c)}
                        title="Revertir cobro"
                        style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', padding: '6px 9px', borderRadius: 7, color: '#ef4444', cursor: 'pointer' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {cobradasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '1.75rem', color: 'var(--text-muted)' }}>
                    Aún no hay cuentas cobradas registradas{(fechaDesde || fechaHasta) ? ' en el rango seleccionado' : ''}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DETALLE DE CUENTA COBRADA */}
      {cuentaDetalleModal && (
        <div
          onClick={() => setCuentaDetalleModal(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{ width: '100%', maxWidth: 480, padding: '1.5rem', background: 'var(--surface-color)' }}
          >
            <h3 style={{ margin: '0 0 4px', color: 'var(--text-main)' }}>
              Detalle {cuentaDetalleModal.folioCuenta} — ECO {cuentaDetalleModal.eco}
            </h3>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Operador: {cuentaDetalleModal.operador} · Aforo: {cuentaDetalleModal.aforoFolio}
            </p>
            <div style={{ display: 'flex', gap: 12, fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--glass-border)' }}>
              <span>Monitoreó: <strong style={{ color: 'var(--text-main)' }}>{cuentaDetalleModal.monitoreadoPor || 'Sin registro'}</strong></span>
              <span>Recaudó: <strong style={{ color: '#10b981' }}>{cuentaDetalleModal.recaudadoPor || 'Sin registro'}</strong></span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: '1rem' }}>
              {RUBROS_ADMIN_LIST.map((r) => {
                const m = cuentaDetalleModal.rubros[r.key] || 0;
                return (
                  <div key={r.key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', opacity: m > 0 ? 1 : 0.45 }}>
                    <span>{r.label}</span>
                    <strong style={{ color: m > 0 ? '#c084fc' : 'var(--text-muted)' }}>{formatMoney(m)}</strong>
                  </div>
                );
              })}
            </div>
            <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Utilidad de la Unidad:</span>
                <strong style={{ color: '#10b981' }}>{formatMoney(cuentaDetalleModal.saldoNetoAforo)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>+ Rubros Empresa:</span>
                <strong style={{ color: '#c084fc' }}>+{formatMoney(cuentaDetalleModal.totalRubros)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '1.05rem', paddingTop: 6, borderTop: '1px dashed var(--glass-border)' }}>
                <span>Total Entregado:</span>
                <span style={{ color: '#3b82f6' }}>{formatMoney(cuentaDetalleModal.efectivoTotalEntregar)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
