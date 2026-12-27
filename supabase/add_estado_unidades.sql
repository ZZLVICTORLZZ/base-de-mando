-- ============================================================================
-- Agrega la columna `estado` a `public.unidades` para distinguir entre:
-- 'Activo', 'Taller', 'Inactiva' y 'Baja' (manteniendo `activo` sincronizado).
-- Ejecutar UNA sola vez en Supabase -> SQL Editor.
-- ============================================================================

ALTER TABLE public.unidades
ADD COLUMN IF NOT EXISTS estado TEXT DEFAULT 'Activo';

UPDATE public.unidades
SET estado = CASE WHEN activo = true THEN 'Activo' ELSE 'Taller' END
WHERE estado IS NULL;
