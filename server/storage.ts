import { eq, desc, and, gte, lt } from "drizzle-orm";
import { db } from "./db";
import {
  users,
  medications,
  sales,
  type User,
  type InsertUser,
  type Medication,
  type InsertMedication,
  type Sale,
  type InsertSale,
} from "@shared/schema";
import bcrypt from "bcryptjs";

export async function createUser(data: InsertUser): Promise<User> {
  const hashedPassword = await bcrypt.hash(data.password, 10);
  const [user] = await db
    .insert(users)
    .values({ ...data, password: hashedPassword })
    .returning();
  return user;
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.username, username));
  return user;
}

export async function getUserById(id: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user;
}

export async function validatePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}

export async function getAllMedications(): Promise<Medication[]> {
  return db.select().from(medications).orderBy(medications.name);
}

export async function getMedicationById(id: string): Promise<Medication | undefined> {
  const [med] = await db.select().from(medications).where(eq(medications.id, id));
  return med;
}

export async function createMedication(data: InsertMedication): Promise<Medication> {
  const [med] = await db.insert(medications).values(data).returning();
  return med;
}

export async function updateMedication(id: string, data: Partial<InsertMedication>): Promise<Medication | undefined> {
  const [med] = await db
    .update(medications)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(medications.id, id))
    .returning();
  return med;
}

export async function deleteMedication(id: string): Promise<void> {
  await db.delete(medications).where(eq(medications.id, id));
}

export async function getAllSales(): Promise<Sale[]> {
  return db.select().from(sales).orderBy(desc(sales.date));
}

export async function getSalesByDateRange(startDate: Date, endDate: Date): Promise<Sale[]> {
  return db
    .select()
    .from(sales)
    .where(and(gte(sales.date, startDate), lt(sales.date, endDate)))
    .orderBy(desc(sales.date));
}

export async function createSale(data: InsertSale & { userId?: string }): Promise<Sale> {
  const med = await getMedicationById(data.medicationId);
  if (!med) throw new Error("Medicament introuvable");
  if (med.stock < data.quantity) throw new Error("Stock insuffisant");

  await db
    .update(medications)
    .set({ stock: med.stock - data.quantity, updatedAt: new Date() })
    .where(eq(medications.id, data.medicationId));

  const [sale] = await db.insert(sales).values(data).returning();
  return sale;
}

export async function deleteSale(id: string): Promise<void> {
  await db.delete(sales).where(eq(sales.id, id));
}
