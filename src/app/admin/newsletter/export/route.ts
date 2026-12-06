import { csvResponse } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { can, getUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const user = await getUser();
  // Same answer for signed-out visitors and for staff without the permission.
  if (!user || !can(user.role, "newsletter")) return new Response("Not found", { status: 404 });

  const subscribers = await db.newsletterSubscriber.findMany({ where: { isSubscribed: true }, orderBy: { createdAt: "asc" }, select: { email: true, source: true, createdAt: true } });
  await audit({ userId: user.id, action: "newsletter.export", entity: "NewsletterSubscriber", summary: `${subscribers.length} subscribers exported` });
  return csvResponse("newsletter-subscribers", [["Email", "Joined (UTC)", "Source"], ...subscribers.map((row) => [row.email, row.createdAt.toISOString().slice(0, 10), row.source])]);
}
