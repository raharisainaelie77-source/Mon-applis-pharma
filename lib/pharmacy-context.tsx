import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from "react";
import type { Medication, Sale } from "./types";
import * as Storage from "./storage";

interface PharmacyContextValue {
  medications: Medication[];
  sales: Sale[];
  loading: boolean;
  refreshData: () => Promise<void>;
  addMedication: (med: Omit<Medication, "id">) => Promise<Medication>;
  updateMedication: (med: Medication) => Promise<void>;
  deleteMedication: (id: string) => Promise<void>;
  addSale: (sale: Omit<Sale, "id">) => Promise<Sale>;
  deleteSale: (id: string) => Promise<void>;
}

const PharmacyContext = createContext<PharmacyContextValue | null>(null);

export function PharmacyProvider({ children }: { children: ReactNode }) {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshData = useCallback(async () => {
    const [meds, sls] = await Promise.all([Storage.getMedications(), Storage.getSales()]);
    setMedications(meds);
    setSales(sls);
    setLoading(false);
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const addMedication = useCallback(async (med: Omit<Medication, "id">) => {
    const newMed = await Storage.addMedication(med);
    setMedications((prev) => [...prev, newMed]);
    return newMed;
  }, []);

  const updateMedication = useCallback(async (med: Medication) => {
    await Storage.updateMedication(med);
    setMedications((prev) => prev.map((m) => (m.id === med.id ? med : m)));
  }, []);

  const deleteMedication = useCallback(async (id: string) => {
    await Storage.deleteMedication(id);
    setMedications((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addSale = useCallback(async (sale: Omit<Sale, "id">) => {
    const newSale = await Storage.addSale(sale);
    setSales((prev) => [...prev, newSale]);
    setMedications((prev) =>
      prev.map((m) =>
        m.id === sale.medicationId ? { ...m, stock: Math.max(0, m.stock - sale.quantity) } : m
      )
    );
    return newSale;
  }, []);

  const deleteSale = useCallback(async (id: string) => {
    await Storage.deleteSale(id);
    setSales((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const value = useMemo(
    () => ({
      medications,
      sales,
      loading,
      refreshData,
      addMedication,
      updateMedication,
      deleteMedication,
      addSale,
      deleteSale,
    }),
    [medications, sales, loading, refreshData, addMedication, updateMedication, deleteMedication, addSale, deleteSale]
  );

  return <PharmacyContext.Provider value={value}>{children}</PharmacyContext.Provider>;
}

export function usePharmacy() {
  const context = useContext(PharmacyContext);
  if (!context) throw new Error("usePharmacy must be used within PharmacyProvider");
  return context;
}
