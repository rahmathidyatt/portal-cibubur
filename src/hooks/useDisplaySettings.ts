import { useEffect, useState } from 'react';
import { DEFAULT_DISPLAY, DISPLAY_CHANGED, getDisplaySettings, type DisplaySettings } from '../services/settingsStore';

/** Saklar tampilan (maskot Epigram, cuaca) dari pengaturan portal; ikut berubah saat admin menyimpan. */
export function useDisplaySettings(): DisplaySettings {
  const [value, setValue] = useState<DisplaySettings>(DEFAULT_DISPLAY);
  useEffect(() => {
    let alive = true;
    const load = () => void getDisplaySettings().then((v) => alive && setValue(v));
    load();
    window.addEventListener(DISPLAY_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(DISPLAY_CHANGED, load);
    };
  }, []);
  return value;
}
