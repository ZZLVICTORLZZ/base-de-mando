-- ============================================================================
-- Función segura para que un Administrador (Nivel >= 9) pueda cambiar la
-- contraseña de cualquier usuario desde Base de Mando -> Personal y Accesos.
-- Ejecutar UNA sola vez en Supabase -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.admin_update_user_password(
  target_user_id uuid,
  new_password text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  caller_level integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para realizar esta acción.';
  END IF;

  SELECT access_level
  INTO caller_level
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;

  IF COALESCE(caller_level, 0) < 9 THEN
    RAISE EXCEPTION 'Permiso denegado: solo administradores (Nivel 9 o 10) pueden cambiar contraseñas.';
  END IF;

  IF new_password IS NULL OR length(trim(new_password)) < 6 THEN
    RAISE EXCEPTION 'La nueva contraseña debe tener al menos 6 caracteres.';
  END IF;

  UPDATE auth.users
  SET
    encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')),
    updated_at = now()
  WHERE id = target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró el usuario en auth.users.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_password(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_password(uuid, text) TO authenticated;
