-- ============================================================
-- Motor F1 — Tablas de Asistencia y Baja de Unidad
-- Ejecutar en Supabase SQL Editor
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Confirmación de asistencia de unidad para el día siguiente
CREATE TABLE IF NOT EXISTS public.f1_asistencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha_operacion date NOT NULL,
  eco text NOT NULL,
  operador_id text,
  operador_nombre text NOT NULL DEFAULT '',
  trabaja boolean NOT NULL DEFAULT true,
  motivo text NOT NULL DEFAULT '',
  registrado_por text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT f1_asistencias_fecha_eco_unique UNIQUE (fecha_operacion, eco)
);

CREATE INDEX IF NOT EXISTS idx_f1_asistencias_fecha
  ON public.f1_asistencias (fecha_operacion DESC);

CREATE INDEX IF NOT EXISTS idx_f1_asistencias_eco
  ON public.f1_asistencias (eco);

ALTER TABLE public.f1_asistencias DISABLE ROW LEVEL SECURITY;

-- 2. Reportes de Baja de la Unidad (cuando un operador baja de su unidad)
CREATE TABLE IF NOT EXISTS public.f1_bajas_unidad (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha date NOT NULL DEFAULT CURRENT_DATE,
  eco text NOT NULL,
  operador_id text,
  operador_nombre text NOT NULL DEFAULT '',
  motivo text NOT NULL DEFAULT 'Baja de unidad',
  notas text NOT NULL DEFAULT '',
  estatus text NOT NULL DEFAULT 'reportada',
  registrado_por text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_f1_bajas_unidad_fecha
  ON public.f1_bajas_unidad (fecha DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_f1_bajas_unidad_eco
  ON public.f1_bajas_unidad (eco);

ALTER TABLE public.f1_bajas_unidad DISABLE ROW LEVEL SECURITY;

-- 3. Habilitar Realtime (seguro aunque la publicación ya sea FOR ALL TABLES o ya incluya la tabla)
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.f1_asistencias;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.f1_bajas_unidad;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END $$;
