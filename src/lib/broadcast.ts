import { admin } from "./supabase.js";

// Envia uma notificação (broadcast) para todos os usuários — usado pelo comando admin.
export async function broadcastFromBot(message: string): Promise<{ sent: number; error?: string }> {
  try {
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const userIds = (data?.users ?? []).map((u) => u.id);
    if (userIds.length === 0) return { sent: 0 };
    const rows = userIds.map((uid) => ({
      user_id: uid,
      type: "system",
      title: "📣 Aviso da PyTrack",
      body: message,
      is_read: false,
      is_broadcast: true,
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin.from("notifications").insert(rows.slice(i, i + 500));
      if (error) return { sent: i, error: error.message };
    }
    return { sent: userIds.length };
  } catch (e) {
    return { sent: 0, error: (e as Error).message };
  }
}
