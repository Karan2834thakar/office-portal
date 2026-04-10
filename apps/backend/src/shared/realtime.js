import { env } from "../config/env.js";
import { getSupabaseAdminClient } from "../config/supabase.js";

export const publishRealtimeEvent = async (channelName, eventName, payload) => {
  if (!env.supabaseRealtimeEnabled || !env.supabaseUrl || !env.supabaseServiceRoleKey) {
    return;
  }

  const supabase = getSupabaseAdminClient();
  const channel = supabase.channel(channelName, {
    config: {
      broadcast: { self: true, ack: false }
    }
  });
  try {
    await channel.subscribe();
    await channel.send({
      type: "broadcast",
      event: eventName,
      payload
    });
  } finally {
    await supabase.removeChannel(channel);
  }
};
