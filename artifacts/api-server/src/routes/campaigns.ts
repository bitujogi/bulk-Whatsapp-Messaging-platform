import { Router } from "express";
import { db } from "@workspace/db";
import { campaignsTable, campaignContactsTable, contactsTable, templatesTable, templateButtonsTable, messageLogsTable, whatsappAccountsTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

const WA_SERVICE_URL = process.env.WHATSAPP_SERVICE_URL || "http://localhost:3001";

async function sendViaWhatsApp(sessionId: string, phone: string, message: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${WA_SERVICE_URL}/send-message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, phone, message }),
      signal: AbortSignal.timeout(15000),
    });
    const data: any = await res.json();
    if (!res.ok) return { success: false, error: data.error || `HTTP ${res.status}` };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

async function getCampaignFull(userId: number, campaignId: number) {
  const [campaign] = await db.select().from(campaignsTable).where(and(eq(campaignsTable.id, campaignId), eq(campaignsTable.user_id, userId)));
  if (!campaign) return null;
  let template = null;
  if (campaign.template_id) {
    const [t] = await db.select().from(templatesTable).where(eq(templatesTable.id, campaign.template_id));
    if (t) {
      const buttons = await db.select().from(templateButtonsTable).where(eq(templateButtonsTable.template_id, t.id));
      template = { ...t, buttons };
    }
  }
  return { ...campaign, template };
}

router.get("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const campaigns = await db.select().from(campaignsTable).where(eq(campaignsTable.user_id, userId)).orderBy(campaignsTable.created_at);
    const full = await Promise.all(campaigns.map(async (c) => {
      let template = null;
      if (c.template_id) {
        const [t] = await db.select().from(templatesTable).where(eq(templatesTable.id, c.template_id));
        if (t) {
          const buttons = await db.select().from(templateButtonsTable).where(eq(templateButtonsTable.template_id, t.id));
          template = { ...t, buttons };
        }
      }
      return { ...c, template };
    }));
    res.json(full);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const { campaign_name, template_id, contact_ids, schedule_time, whatsapp_account_id } = req.body;
    if (!campaign_name || !template_id || !contact_ids || !Array.isArray(contact_ids) || !whatsapp_account_id) {
      return res.status(400).json({ error: "Validation error", message: "campaign_name, template_id, contact_ids, and whatsapp_account_id are required" });
    }
    const [campaign] = await db.insert(campaignsTable).values({
      user_id: userId,
      campaign_name,
      template_id,
      whatsapp_account_id,
      status: "draft",
      schedule_time: schedule_time ? new Date(schedule_time) : null,
      total_contacts: contact_ids.length,
      sent_count: 0,
      failed_count: 0,
    }).returning();
    if (contact_ids.length > 0) {
      await db.insert(campaignContactsTable).values(
        contact_ids.map((cid: number) => ({ campaign_id: campaign.id, contact_id: cid, status: "pending" }))
      );
    }
    const result = await getCampaignFull(userId, campaign.id);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const result = await getCampaignFull(userId, id);
    if (!result) return res.status(404).json({ error: "Not found", message: "Campaign not found" });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    await db.delete(campaignsTable).where(and(eq(campaignsTable.id, id), eq(campaignsTable.user_id, userId)));
    res.json({ message: "Campaign deleted", success: true });
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.post("/:id/start", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const campaign = await getCampaignFull(userId, id);
    if (!campaign) return res.status(404).json({ error: "Not found", message: "Campaign not found" });
    if (campaign.status === "running") return res.status(400).json({ error: "Already running", message: "Campaign is already running" });

    // Verify the WhatsApp account is connected
    const [waAccount] = await db.select().from(whatsappAccountsTable).where(
      and(eq(whatsappAccountsTable.id, campaign.whatsapp_account_id!), eq(whatsappAccountsTable.user_id, userId))
    );
    if (!waAccount) {
      return res.status(400).json({ error: "No WhatsApp account", message: "WhatsApp account not found" });
    }
    if (waAccount.status !== "connected") {
      return res.status(400).json({ 
        error: "WhatsApp not connected", 
        message: `WhatsApp account '${waAccount.session_name}' is not connected. Please connect it first by scanning the QR code.` 
      });
    }

    const sessionId = `user_${userId}_account_${waAccount.id}`;

    await db.update(campaignsTable).set({ status: "running" }).where(eq(campaignsTable.id, id));

    // Respond immediately so the UI updates to "running"
    res.json({ message: "Campaign started", success: true });

    // Continue sending in background (fire and forget)
    setImmediate(async () => {
      try {
        const campaignContacts = await db.select().from(campaignContactsTable).where(eq(campaignContactsTable.campaign_id, id));
        const contactIds = campaignContacts.map(cc => cc.contact_id);
        let contacts: any[] = [];
        if (contactIds.length > 0) {
          contacts = await db.select().from(contactsTable).where(inArray(contactsTable.id, contactIds));
        }

        const template = campaign.template;
        let sentCount = 0;
        let failedCount = 0;

        for (const contact of contacts) {
          // Build personalized message from template
          let message = template?.message || "";
          message = message
            .replace(/\{name\}/gi, contact.name || "")
            .replace(/\{phone\}/gi, contact.phone || "")
            .replace(/\{company\}/gi, contact.tags || "");

          // Append button URLs as plain text links (WhatsApp doesn't support buttons in bulk)
          if (template?.buttons && template.buttons.length > 0) {
            const links = template.buttons
              .filter((b: any) => b.button_url)
              .map((b: any) => `${b.button_text}: ${b.button_url}`)
              .join("\n");
            if (links) message += `\n\n${links}`;
          }

          // Send via real WhatsApp service
          const result = await sendViaWhatsApp(sessionId, contact.phone, message);

          if (result.success) {
            sentCount++;
            await db.insert(messageLogsTable).values({
              user_id: userId,
              campaign_id: id,
              phone: contact.phone,
              message,
              status: "sent",
              sent_at: new Date(),
            });
          } else {
            failedCount++;
            await db.insert(messageLogsTable).values({
              user_id: userId,
              campaign_id: id,
              phone: contact.phone,
              message,
              status: "failed",
              error_message: result.error || "Failed to deliver",
            });
          }

          // Small delay between messages to avoid WhatsApp rate limiting
          await new Promise(resolve => setTimeout(resolve, 1500));
        }

        await db.update(campaignsTable).set({
          status: "completed",
          sent_count: sentCount,
          failed_count: failedCount,
        }).where(eq(campaignsTable.id, id));

        console.log(`[Campaign ${id}] Completed: ${sentCount} sent, ${failedCount} failed`);
      } catch (err: any) {
        console.error(`[Campaign ${id}] Error during sending:`, err.message);
        await db.update(campaignsTable).set({ status: "failed" }).where(eq(campaignsTable.id, id));
      }
    });

  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

router.get("/:id/logs", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    const id = parseInt(req.params.id);
    const logs = await db.select().from(messageLogsTable).where(and(eq(messageLogsTable.user_id, userId), eq(messageLogsTable.campaign_id, id)));
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

export default router;
