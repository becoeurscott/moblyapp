import { env } from '../config/env';

/**
 * WhatsApp delivery through the self-hosted `wa-otp` sender on the VPS.
 *
 * Transport only, like Twilio in sms.ts: code generation, hashing, attempt
 * caps and per-phone budgets stay in services/otp.ts.
 */

export function whatsappConfigured(): boolean {
  return env.whatsapp.configured;
}

export type WhatsAppResult =
  | { ok: true; id?: string }
  | { ok: false; reason: 'not_on_whatsapp' | 'rate_limited' | 'unavailable' };

export async function sendWhatsApp(e164: string, text: string): Promise<WhatsAppResult> {
  const to = e164.replace(/\D/g, '');
  try {
    const res = await fetch(`${env.whatsapp.url.replace(/\/$/, '')}/send`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.whatsapp.apiKey}`,
      },
      body: JSON.stringify({ to, text }),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (res.ok) return { ok: true, id: data.id };
    if (data.error === 'NOT_ON_WHATSAPP') return { ok: false, reason: 'not_on_whatsapp' };
    if (res.status === 429) return { ok: false, reason: 'rate_limited' };
    console.error('[whatsapp] send failed', { status: res.status, error: data.error });
    return { ok: false, reason: 'unavailable' };
  } catch (err) {
    console.error('[whatsapp] sender unreachable', err instanceof Error ? err.message : String(err));
    return { ok: false, reason: 'unavailable' };
  }
}
