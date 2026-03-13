import { Router } from "express";
import { db } from "@workspace/db";
import { chatMessagesTable, contactsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

router.get("/conversations", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const messages = await db.select().from(chatMessagesTable).where(eq(chatMessagesTable.user_id, userId)).orderBy(desc(chatMessagesTable.created_at));
    
    const conversationMap = new Map<string, any>();
    for (const msg of messages) {
      if (!conversationMap.has(msg.phone)) {
        conversationMap.set(msg.phone, {
          phone: msg.phone,
          last_message: msg.message,
          last_message_at: msg.created_at,
          unread_count: msg.direction === "inbound" && !msg.is_read ? 1 : 0,
          contact_name: null,
        });
      } else if (msg.direction === "inbound" && !msg.is_read) {
        const conv = conversationMap.get(msg.phone);
        conv.unread_count++;
      }
    }

    const conversations = Array.from(conversationMap.values());
    const contacts = await db.select().from(contactsTable).where(eq(contactsTable.user_id, userId));
    const contactMap = new Map(contacts.map(c => [c.phone, c.name]));
    
    for (const conv of conversations) {
      conv.contact_name = contactMap.get(conv.phone) || null;
    }

    res.json(conversations);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/conversations/:phone", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const phone = req.params.phone;
    const limit = parseInt(req.query.limit as string) || 50;
    
    const messages = await db.select().from(chatMessagesTable)
      .where(and(eq(chatMessagesTable.user_id, userId), eq(chatMessagesTable.phone, phone)))
      .orderBy(chatMessagesTable.created_at)
      .limit(limit);
    
    await db.update(chatMessagesTable).set({ is_read: true })
      .where(and(eq(chatMessagesTable.user_id, userId), eq(chatMessagesTable.phone, phone), eq(chatMessagesTable.direction, "inbound")));
    
    res.json(messages);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/send", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const { phone, message, whatsapp_account_id } = req.body;
    if (!phone || !message || !whatsapp_account_id) {
      return res.status(400).json({ error: "Validation error", message: "phone, message, and whatsapp_account_id are required" });
    }
    const [msg] = await db.insert(chatMessagesTable).values({
      user_id: userId,
      phone,
      message,
      direction: "outbound",
      is_read: true,
    }).returning();
    res.json(msg);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
