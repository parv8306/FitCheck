import { createContext, useContext, useEffect, useState } from "react";

export const UNIT_MODES = {
  INCHES: "inches",
  CM: "cm",
  BOTH: "both",
};

const STORAGE_KEY = "fc_unit_mode";
const UnitContext = createContext(null);

export function UnitProvider({ children }) {
  const [unitMode, setUnitMode] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === UNIT_MODES.CM || saved === UNIT_MODES.BOTH) return saved;
      return UNIT_MODES.INCHES;
    } catch {
      return UNIT_MODES.INCHES;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, unitMode);
    } catch {
      /* ignore */
    }
  }, [unitMode]);

  return (
    <UnitContext.Provider value={{ unitMode, setUnitMode }}>
      {children}
    </UnitContext.Provider>
  );
}

export function useUnitMode() {
  const ctx = useContext(UnitContext);
  if (!ctx) {
    throw new Error("useUnitMode must be used within UnitProvider");
  }
  return ctx;
}
