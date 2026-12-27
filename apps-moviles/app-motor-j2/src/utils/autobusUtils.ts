export const AUTO_BUS_HIGHLIGHT_COLOR = '#FACC15'; // Amarillo marcatextos automático para Autobuses

export function cleanEcoNum(eco?: string | number | null): string {
  return String(eco ?? '').replace(/[^0-9]/g, '').trim();
}

export function isAutobusTipo(tipo?: string | null): boolean {
  const norm = String(tipo ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  return norm === 'autobus';
}

export function buildAutobusSet(unidadesList: any[]): Set<string> {
  const set = new Set<string>();
  (unidadesList || []).forEach((u) => {
    if (isAutobusTipo(u?.tipo)) {
      const num = cleanEcoNum(u?.numero);
      if (num) set.add(num);
    }
  });
  return set;
}

export function isAutobusEco(eco: any, autobusSet: Set<string>): boolean {
  const num = cleanEcoNum(eco);
  return Boolean(num && autobusSet.has(num));
}

export function applyAutoBusHighlightToRows(rows: any[], autobusSet: Set<string>): any[] {
  if (!Array.isArray(rows) || autobusSet.size === 0) return rows || [];
  return rows.map((r) => {
    if (!r) return r;
    if (isAutobusEco(r.eco, autobusSet) && !r.highlightColor) {
      return { ...r, highlightColor: AUTO_BUS_HIGHLIGHT_COLOR };
    }
    return r;
  });
}

export function resolveEcoHighlight(
  prevEco: any,
  nextEco: any,
  prevColor: string | null | undefined,
  autobusSet: Set<string>
): string | null {
  if (isAutobusEco(nextEco, autobusSet)) {
    return prevColor || AUTO_BUS_HIGHLIGHT_COLOR;
  }
  // Si antes era autobús con el color automático y se cambió a unidad chica o se borró, limpiar marcatextos automático
  if (isAutobusEco(prevEco, autobusSet) && prevColor === AUTO_BUS_HIGHLIGHT_COLOR) {
    return null;
  }
  return prevColor ?? null;
}
