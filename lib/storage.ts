import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import type { Medication, Sale } from "./types";

const MEDICATIONS_KEY = "@pharma_medications";
const SALES_KEY = "@pharma_sales";

export async function getMedications(): Promise<Medication[]> {
  const data = await AsyncStorage.getItem(MEDICATIONS_KEY);
  return data ? JSON.parse(data) : [];
}

export async function saveMedications(meds: Medication[]): Promise<void> {
  await AsyncStorage.setItem(MEDICATIONS_KEY, JSON.stringify(meds));
}

export async function addMedication(med: Omit<Medication, "id">): Promise<Medication> {
  const meds = await getMedications();
  const newMed: Medication = { ...med, id: Crypto.randomUUID() };
  meds.push(newMed);
  await saveMedications(meds);
  return newMed;
}

export async function updateMedication(med: Medication): Promise<void> {
  const meds = await getMedications();
  const idx = meds.findIndex((m) => m.id === med.id);
  if (idx !== -1) {
    meds[idx] = med;
    await saveMedications(meds);
  }
}

export async function deleteMedication(id: string): Promise<void> {
  const meds = await getMedications();
  await saveMedications(meds.filter((m) => m.id !== id));
}

export async function getSales(): Promise<Sale[]> {
  const data = await AsyncStorage.getItem(SALES_KEY);
  return data ? JSON.parse(data) : [];
}

export async function saveSales(sales: Sale[]): Promise<void> {
  await AsyncStorage.setItem(SALES_KEY, JSON.stringify(sales));
}

export async function addSale(sale: Omit<Sale, "id">): Promise<Sale> {
  const sales = await getSales();
  const newSale: Sale = { ...sale, id: Crypto.randomUUID() };
  sales.push(newSale);
  await saveSales(sales);

  const meds = await getMedications();
  const med = meds.find((m) => m.id === sale.medicationId);
  if (med) {
    med.stock = Math.max(0, med.stock - sale.quantity);
    await saveMedications(meds);
  }

  return newSale;
}

export async function deleteSale(id: string): Promise<void> {
  const sales = await getSales();
  await saveSales(sales.filter((s) => s.id !== id));
}

export function getSalesToday(sales: Sale[]): Sale[] {
  const today = new Date().toISOString().split("T")[0];
  return sales.filter((s) => s.date.startsWith(today));
}

export function getSalesByDate(sales: Sale[], date: string): Sale[] {
  return sales.filter((s) => s.date.startsWith(date));
}
