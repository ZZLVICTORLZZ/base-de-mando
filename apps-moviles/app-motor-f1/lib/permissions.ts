import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * En todo el ecosistema Saturno V, los usuarios con nivel 9 o 10
 * son Administradores con acceso total y capacidad de modificar cualquier módulo.
 */
export const getUserLevel = async (): Promise<number> => {
  try {
    const levelStr = await AsyncStorage.getItem('f1_user_level');
    return levelStr ? parseInt(levelStr, 10) || 0 : 0;
  } catch {
    return 0;
  }
};

export const isAdmin = async (): Promise<boolean> => {
  try {
    const flag = await AsyncStorage.getItem('f1_is_admin');
    const level = await getUserLevel();
    return flag === 'true' || level >= 9;
  } catch {
    return false;
  }
};
