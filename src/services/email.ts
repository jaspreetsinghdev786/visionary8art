import "server-only";
import { db } from "@/lib/db";
import { getSettings } from "@/services/settings";

type SendInput = {
  to: string;
  /** Key of an EmailTemplate row. Admins edit the wording in the dashboard. */
  template: string;
  vars: Record<string, string | number | null | undefined>;
  userId?: string | null;
  orderId?: string | null;
};

function render(text: string, vars: Record<string, string>) {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) => vars[key] ?? "").replace(/\n{3,}/g, "\n\n");
}

/**
 * Sends a transactional email and records it as a Notification.
 *
 * Without RESEND_API_KEY nothing is delivered: the message is stored with status LOGGED so
 * it is visible in the admin area and the gap is obvious. This function never throws, so a
 * mail outage cannot fail an order or a payment.
 */
export async function sendEmail({ to, template, vars, userId, orderId }: SendInput) {
  try {
    const [row, settings] = await Promise.all([db.emailTemplate.findUnique({ where: { key: template } }), getSettings()]);
    if (!row || !row.isActive) return;

    const values: Record<string, string> = { storeName: settings.storeName };
    for (const [key, value] of Object.entries(vars)) values[key] = value == null ? "" : String(value);
    const subject = render(row.subject, values).replace(/[\r\n]+/g, " ");
    const body = render(row.body, values);

    let status: "SENT" | "FAILED" | "LOGGED" = "LOGGED";
    let error: string | null = null;

    if (process.env.RESEND_API_KEY) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM ?? `${settings.storeName} <orders@example.com>`,
          to: [to],
          subject,
          text: body,
          ...(settings.supportEmail ? { reply_to: settings.supportEmail } : {}),
        }),
      });
      status = response.ok ? "SENT" : "FAILED";
      if (!response.ok) error = `Resend ${response.status}: ${(await response.text()).slice(0, 300)}`;
    }

    await db.notification.create({ data: { userId: userId ?? null, orderId: orderId ?? null, email: to, template, subject, body, status, error } });
  } catch (error) {
    console.error(`[email] ${template} to ${to} failed`, error);
  }
}
