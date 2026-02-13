import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from "react";
import type { Medication, Sale } from "./types";
import { apiRequest, getApiUrl } from "./query-client";
import { fetch } from "expo/fetch";

interface PharmacyContextValue {
  medications: Medication[];
  sales: Sale[];
  loading: boolean;
  refreshData: () => Promise<void>;
  addMedication: (med: { name: string; category: string; price: number; stock: number }) => Promise<Medication>;
  updateMedication: (id: string, data: Partial<{ name: string; category: string; price: number; stock: number }>) => Promise<void>;
  deleteMedication: (id: string) => Promise<void>;
  addSale: (sale: { medicationId: string; medicationName: string; quantity: number; unitPrice: number; totalPrice: number }) => Promise<Sale>;
  deleteSale: (id: string) => Promise<void>;
}

const PharmacyContext = createContext<PharmacyContextValue | null>(null);

export function PharmacyProvider({ children }: { children: ReactNode }) {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshData = useCallback(async () => {
    try {
      const baseUrl = getApiUrl();
      const [medsRes, salesRes] = await Promise.all([
        fetch(new URL("/api/medications", baseUrl).toString(), { credentials: "include" }),
        fetch(new URL("/api/sales", baseUrl).toString(), { credentials: "include" }),
      ]);

      if (medsRes.ok) {
        const medsData = await medsRes.json();
        setMedications(medsData);
      }
      if (salesRes.ok) {
        const salesData = await salesRes.json();
        setSales(salesData);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const addMedication = useCallback(async (med: { name: string; category: string; price: number; stock: number }) => {
    const res = await apiRequest("POST", "/api/medications", med);
    const newMed = await res.json();
    setMedications((prev) => [...prev, newMed].sort((a, b) => a.name.localeCompare(b.name)));
    return newMed;
  }, []);

  const updateMedication = useCallback(async (id: string, data: Partial<{ name: string; category: string; price: number; stock: number }>) => {
    const res = await apiRequest("PUT", `/api/medications/${id}`, data);
    const updated = await res.json();
    setMedications((prev) => prev.map((m) => (m.id === id ? updated : m)));
  }, []);

  const deleteMedication = useCallback(async (id: string) => {
    await apiRequest("DELETE", `/api/medications/${id}`);
    setMedications((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addSale = useCallback(async (sale: { medicationId: string; medicationName: string; quantity: number; unitPrice: number; totalPrice: number }) => {
    const res = await apiRequest("POST", "/api/sales", sale);
    const newSale = await res.json();
    setSales((prev) => [newSale, ...prev]);
    setMedications((prev) =>
      prev.map((m) =>
        m.id === sale.medicationId ? { ...m, stock: Math.max(0, m.stock - sale.quantity) } : m
      )
    );
    return newSale;
  }, []);

  const deleteSale = useCallback(async (id: string) => {
    await apiRequest("DELETE", `/api/sales/${id}`);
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
