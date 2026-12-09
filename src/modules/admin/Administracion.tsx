import { useState, useEffect } from 'react';
import { ArrowLeft, Layers, Search, RefreshCw, Calendar } from 'lucide-react';
import {
  ADMIN_RUBROS_TABS,
  getRegistrosPorRubro,
  type AdminRubroKey,
  type RubroRegistroRow,
} from '../../lib/aforoRubrosStore';

function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const TabRubroRegistro = ({
  activeRubro,
  fechaDesde,
  fechaHasta,
  onChangeDesde,
  onChangeHasta,
  onSelectRubro,
  onBack,
}: {
  activeRubro: AdminRubroKey;
  fechaDesde: string;
  fechaHasta: string;
  onChangeDesde: (f: string) => void;
  onChangeHasta: (f: string) => void;
  onSelectRubro: (k: AdminRubroKey) => void;
  onBack: () => void;
}) => {
  const [rows, setRows] = useState<RubroRegistroRow[]>([]);
  const [search, setSearch] = useState('');

  const rubroInfo = ADMIN_RUBROS_TABS.find((r) => r.key === activeRubro) || ADMIN_RUBROS_TABS[0];
  const isRecaudacionUnidades = activeRubro === 'recaudacion_unidades';

  const reloadRows = () => {
    setRows(getRegistrosPorRubro(activeRubro, fechaDesde || undefined, fechaHasta || undefined));
  };

  useEffect(() => {
    reloadRows();
  }, [activeRubro, fechaDesde, fechaHasta]);

  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.eco.toLowerCase().includes(q) ||
      r.folioCuenta.toLowerCase().includes(q) ||
      r.aforoFolio.toLowerCase().includes(q) ||
      r.operador.toLowerCase().includes(q) ||
      r.modalidad.toLowerCase().includes(q) ||
      r.monitoreadoPor.toLowerCase().includes(q) ||
      r.recaudadoPor.toLowerCase().includes(q)
    );
  });

  const totalAcumulado = filtered.reduce((acc, r) => acc + r.montoRubro, 0);
  const fmt = (v: number) => `$${v.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

  return (
    <div className="animate-fade-in" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button
            onClick={onBack}
            style={{ background: 'var(--surface-color)', border: '1px solid var(--glass-border)', padding: '9px 11px', borderRadius: '10px', color: 'var(--text-main)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 style={{ fontSize: '1.45rem', color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: rubroInfo.color, display: 'inline-block' }} />
              {rubroInfo.label}
            </h2>
            <p style={{ color: 'var(--text-muted)', margin: '3px 0 0', fontSize: '0.85rem' }}>
              {isRecaudacionUnidades
                ? 'Registro oficial de las utilidades de cada unidad (A Aforo o A Cuenta) cobradas en Recaudación.'
                : 'Movimientos provenientes de cuentas cobradas en Recaudación (registrados originalmente en Monitoreo).'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ background: 'var(--surface-color)', border: `1px solid ${rubroInfo.color}`, borderRadius: 12, padding: '8px 16px', textAlign: 'right' }}>
            <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
              {isRecaudacionUnidades ? 'Utilidad Acumulada' : 'Total Acumulado'} ({filtered.length} reg.)
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 900, color: rubroInfo.color }}>{fmt(totalAcumulado)}</div>
          </div>
          <button
            onClick={reloadRows}
            style={{ background: 'var(--surface-color)', border: '1px solid var(--glass-border)', padding: '10px', borderRadius: '10px', color: 'var(--primary)', cursor: 'pointer' }}
            title="Actualizar registros"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      {/* Selector rápido entre todos los rubros */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: '1.25rem' }}>
        {ADMIN_RUBROS_TABS.map((r) => {
          const isAct = r.key === activeRubro;
          return (
            <button
              key={r.key}
              onClick={() => onSelectRubro(r.key)}
              style={{
                padding: '6px 12px',
                borderRadius: 99,
                border: `1px solid ${isAct ? r.color : 'var(--glass-border)'}`,
                background: isAct ? r.color : 'var(--surface-color)',
                color: isAct ? '#fff' : 'var(--text-main)',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
              }}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      <div className="glass-panel" style={{ padding: '1.25rem 1.4rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: '1rem', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220, maxWidth: 360 }}>
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Buscar ECO, folio, operador o usuario..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', padding: '9px 12px 9px 34px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'var(--bg-color)', color: 'var(--text-main)' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-color)', border: '1px solid var(--glass-border)', borderRadius: 8, padding: '7px 10px' }}>
            <Calendar size={15} color="var(--primary)" />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>Desde</span>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => onChangeDesde(e.target.value)}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', fontSize: '0.8rem', fontWeight: 600, outline: 'none' }}
            />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>→</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>Hasta</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => onChangeHasta(e.target.value)}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', fontSize: '0.8rem', fontWeight: 600, outline: 'none' }}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const hoy = getTodayISO();
              onChangeDesde(hoy);
              onChangeHasta(hoy);
            }}
            style={{ padding: '8px 11px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'var(--bg-color)', color: 'var(--text-main)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
          >
            Hoy
          </button>
          {(fechaDesde || fechaHasta) && (
            <button
              type="button"
              onClick={() => {
                onChangeDesde('');
                onChangeHasta('');
              }}
              style={{ padding: '8px 11px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700 }}
            >
              Todas
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--glass-border)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '10px' }}>Fecha Cobro</th>
                <th style={{ padding: '10px' }}>Folio Cuenta</th>
                <th style={{ padding: '10px' }}>Folio Aforo</th>
                <th style={{ padding: '10px' }}>Unidad (ECO)</th>
                {isRecaudacionUnidades && <th style={{ padding: '10px' }}>Modalidad</th>}
                <th style={{ padding: '10px' }}>Operador</th>
                <th style={{ padding: '10px' }}>Monitoreó</th>
                <th style={{ padding: '10px' }}>Recaudó</th>
                {!isRecaudacionUnidades && <th style={{ padding: '10px', textAlign: 'right' }}>Utilidad Cuenta</th>}
                <th style={{ padding: '10px', textAlign: 'right' }}>
                  {isRecaudacionUnidades ? 'Utilidad Unidad' : `Monto ${rubroInfo.label}`}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const isCuenta = row.modalidad === 'A Cuenta';
                return (
                  <tr key={`${row.cuentaId}_${activeRubro}`} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <td style={{ padding: '11px 10px', color: 'var(--text-muted)' }}>
                      {new Date(row.fechaRecaudacion).toLocaleString()}
                    </td>
                    <td style={{ padding: '11px 10px', fontWeight: 700 }}>{row.folioCuenta}</td>
                    <td style={{ padding: '11px 10px', color: 'var(--text-muted)' }}>{row.aforoFolio}</td>
                    <td style={{ padding: '11px 10px', fontWeight: 800, color: 'var(--primary)' }}>ECO {row.eco}</td>
                    {isRecaudacionUnidades && (
                      <td style={{ padding: '11px 10px' }}>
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
                          {row.modalidad}
                        </span>
                      </td>
                    )}
                    <td style={{ padding: '11px 10px' }}>{row.operador}</td>
                    <td style={{ padding: '11px 10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{row.monitoreadoPor}</td>
                    <td style={{ padding: '11px 10px', fontSize: '0.8rem', color: '#10b981', fontWeight: 600 }}>{row.recaudadoPor}</td>
                    {!isRecaudacionUnidades && (
                      <td style={{ padding: '11px 10px', textAlign: 'right', color: 'var(--text-muted)' }}>
                        {fmt(row.utilidadCuenta)}
                      </td>
                    )}
                    <td style={{ padding: '11px 10px', textAlign: 'right', fontWeight: 900, fontSize: '0.96rem', color: rubroInfo.color }}>
                      {fmt(row.montoRubro)}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '2.25rem', color: 'var(--text-muted)' }}>
                    No hay registros cobrados para <strong>{rubroInfo.label}</strong>{(fechaDesde || fechaHasta) ? ' en el rango seleccionado' : ''}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const Administracion = () => {
  const [view, setView] = useState<'dashboard' | 'rubro'>('dashboard');
  const [selectedRubro, setSelectedRubro] = useState<AdminRubroKey>('recaudacion_unidades');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');

  const rangoTexto =
    fechaDesde && fechaHasta
      ? `${fechaDesde} → ${fechaHasta}`
      : fechaDesde
      ? `Desde ${fechaDesde}`
      : fechaHasta
      ? `Hasta ${fechaHasta}`
      : 'Histórico';

  if (view === 'dashboard') {
    return (
      <div className="animate-fade-in">
        <div className="topbar" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <h1 className="page-title">Administración — Rubros y Utilidades</h1>
            <p className="page-subtitle" style={{ marginBottom: 0 }}>
              Tablas de registro de Recaudación de Unidades (Utilidades) y los 8 rubros provenientes de Recaudación.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--surface-color)', border: '1px solid var(--glass-border)', borderRadius: 8, padding: '7px 11px' }}>
              <Calendar size={15} color="var(--primary)" />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>Desde</span>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', fontSize: '0.82rem', fontWeight: 600, outline: 'none' }}
              />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>→</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>Hasta</span>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', fontSize: '0.82rem', fontWeight: 600, outline: 'none' }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const hoy = getTodayISO();
                setFechaDesde(hoy);
                setFechaHasta(hoy);
              }}
              style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'var(--surface-color)', color: 'var(--text-main)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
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
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
              >
                Todas las fechas
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
          <Layers size={20} color="var(--primary)" />
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--text-main)' }}>
            Selecciona un Rubro para ver su Tabla de Registro ({rangoTexto})
          </h2>
        </div>

        <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))' }}>
          {ADMIN_RUBROS_TABS.map((r) => {
            const regRows = getRegistrosPorRubro(r.key, fechaDesde || undefined, fechaHasta || undefined);
            const total = regRows.reduce((acc, x) => acc + x.montoRubro, 0);
            return (
              <div
                key={r.key}
                onClick={() => {
                  setSelectedRubro(r.key);
                  setView('rubro');
                }}
                className="glass-card table-row-hover"
                style={{
                  padding: '1.4rem 1.5rem',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                  borderLeft: `4px solid ${r.color}`,
                  background: r.isUtilidad ? 'rgba(16, 185, 129, 0.08)' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--text-main)' }}>{r.label}</h3>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {regRows.length} reg.
                  </span>
                </div>
                <div style={{ fontSize: '1.55rem', fontWeight: 900, color: r.color }}>
                  ${total.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {r.isUtilidad ? 'Utilidades registradas por unidad →' : 'Ver tabla de registro →'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="tab-content" style={{ height: '100%' }}>
      <TabRubroRegistro
        activeRubro={selectedRubro}
        fechaDesde={fechaDesde}
        fechaHasta={fechaHasta}
        onChangeDesde={setFechaDesde}
        onChangeHasta={setFechaHasta}
        onSelectRubro={(k) => setSelectedRubro(k)}
        onBack={() => setView('dashboard')}
      />
    </div>
  );
};
