import { Router } from "express";
import { db } from "@workspace/db";
import { whatsappAccountsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

const qrSessions = new Map<number, { qr: string; status: string }>();

router.get("/accounts", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const accounts = await db.select().from(whatsappAccountsTable).where(eq(whatsappAccountsTable.user_id, userId));
    res.json(accounts);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/accounts", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const { session_name } = req.body;
    if (!session_name) {
      return res.status(400).json({ error: "Validation error", message: "session_name is required" });
    }
    const [account] = await db.insert(whatsappAccountsTable).values({
      user_id: userId,
      session_name,
      status: "disconnected",
    }).returning();
    res.status(201).json(account);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/accounts/:id/qr", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const [account] = await db.select().from(whatsappAccountsTable).where(and(eq(whatsappAccountsTable.id, id), eq(whatsappAccountsTable.user_id, userId)));
    if (!account) return res.status(404).json({ error: "Not found", message: "Account not found" });

    await db.update(whatsappAccountsTable).set({ status: "connecting" }).where(eq(whatsappAccountsTable.id, id));

    const demoQR = `data:image/svg+xml;base64,${Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
        <rect width="200" height="200" fill="white"/>
        <rect x="10" y="10" width="80" height="80" fill="none" stroke="black" stroke-width="5"/>
        <rect x="110" y="10" width="80" height="80" fill="none" stroke="black" stroke-width="5"/>
        <rect x="10" y="110" width="80" height="80" fill="none" stroke="black" stroke-width="5"/>
        <rect x="25" y="25" width="50" height="50" fill="black"/>
        <rect x="125" y="25" width="50" height="50" fill="black"/>
        <rect x="25" y="125" width="50" height="50" fill="black"/>
        <text x="100" y="195" text-anchor="middle" font-size="8" fill="#666">Scan with WhatsApp</text>
        <text x="100" y="105" text-anchor="middle" font-size="7" fill="#888">Demo QR - Use Node.js service for real QR</text>
      </svg>
    `).toString("base64")}`;

    qrSessions.set(id, { qr: demoQR, status: "waiting" });
    res.json({ qr_code: demoQR, status: "waiting" });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/accounts/:id/status", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const [account] = await db.select().from(whatsappAccountsTable).where(and(eq(whatsappAccountsTable.id, id), eq(whatsappAccountsTable.user_id, userId)));
    if (!account) return res.status(404).json({ error: "Not found", message: "Account not found" });
    res.json(account);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/accounts/:id/disconnect", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    await db.update(whatsappAccountsTable).set({ status: "disconnected", phone_number: null }).where(and(eq(whatsappAccountsTable.id, id), eq(whatsappAccountsTable.user_id, userId)));
    qrSessions.delete(id);
    res.json({ message: "WhatsApp disconnected", success: true });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
