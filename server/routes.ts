import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "node:http";
import { randomBytes } from "crypto";
import { pool } from "./db";
import {
  createUser,
  getUserByUsername,
  getUserById,
  validatePassword,
  getAllMedications,
  createMedication,
  updateMedication,
  deleteMedication,
  getAllSales,
  getSalesByDateRange,
  createSale,
  deleteSale,
} from "./storage";
import { insertMedicationSchema, insertSaleSchema, loginSchema } from "@shared/schema";

const tokenStore = new Map<string, { userId: string; expiresAt: number }>();

function generateToken(): string {
  return randomBytes(32).toString("hex");
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Non autorise" });
  }
  const token = authHeader.slice(7);
  const session = tokenStore.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) tokenStore.delete(token);
    return res.status(401).json({ message: "Session expiree" });
  }
  (req as any).userId = session.userId;
  next();
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { username, password } = loginSchema.parse(req.body);
      const fullName = req.body.fullName || "";

      const existing = await getUserByUsername(username);
      if (existing) {
        return res.status(400).json({ message: "Ce nom d'utilisateur existe deja" });
      }

      const user = await createUser({ username, password, fullName });
      const token = generateToken();
      tokenStore.set(token, { userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });

      return res.json({
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        token,
      });
    } catch (error: any) {
      return res.status(400).json({ message: error.message || "Erreur lors de l'inscription" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = loginSchema.parse(req.body);

      const user = await getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ message: "Identifiants incorrects" });
      }

      const valid = await validatePassword(password, user.password);
      if (!valid) {
        return res.status(401).json({ message: "Identifiants incorrects" });
      }

      const token = generateToken();
      tokenStore.set(token, { userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });

      return res.json({
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        token,
      });
    } catch (error: any) {
      return res.status(400).json({ message: error.message || "Erreur de connexion" });
    }
  });

  app.post("/api/auth/logout", requireAuth, (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (authHeader) {
      const token = authHeader.slice(7);
      tokenStore.delete(token);
    }
    return res.json({ message: "Deconnecte" });
  });

  app.get("/api/auth/me", requireAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId;
    const user = await getUserById(userId);
    if (!user) {
      return res.status(401).json({ message: "Utilisateur introuvable" });
    }
    return res.json({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
    });
  });

  app.get("/api/medications", requireAuth, async (_req: Request, res: Response) => {
    try {
      const meds = await getAllMedications();
      return res.json(meds);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/medications", requireAuth, async (req: Request, res: Response) => {
    try {
      const data = insertMedicationSchema.parse(req.body);
      const med = await createMedication(data);
      return res.json(med);
    } catch (error: any) {
      return res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/medications/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const data = insertMedicationSchema.partial().parse(req.body);
      const med = await updateMedication(id, data);
      if (!med) return res.status(404).json({ message: "Medicament introuvable" });
      return res.json(med);
    } catch (error: any) {
      return res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/medications/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await deleteMedication(id);
      return res.json({ message: "Supprime" });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/sales", requireAuth, async (req: Request, res: Response) => {
    try {
      const { startDate, endDate } = req.query;
      let result;
      if (startDate && endDate) {
        result = await getSalesByDateRange(new Date(startDate as string), new Date(endDate as string));
      } else {
        result = await getAllSales();
      }
      return res.json(result);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/sales", requireAuth, async (req: Request, res: Response) => {
    try {
      const data = insertSaleSchema.parse(req.body);
      const sale = await createSale({ ...data, userId: req.session.userId });
      return res.json(sale);
    } catch (error: any) {
      return res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/sales/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await deleteSale(id);
      return res.json({ message: "Supprime" });
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
