import "server-only";

/**
 * WhatsApp Business Cloud API (Meta). Only message templates approved in your WhatsApp Business account can be
 * sent to customers, and only to customers who opted in. Disabled unless both variables below are set.
 * Template body convention: {{1}} = customer's first name, {{2}} = order number.
 */
export interface WhatsAppProvider {
  sendTemplate(toDigits: string, template: string, params: string[]): Promise<void>;
}

export function getWhatsAppProvider(): WhatsAppProvider | null {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return null;
  const lang = process.env.WHATSAPP_TEMPLATE_LANG || "en";
  return {
    async sendTemplate(to, template, params) {
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp", to, type: "template",
          template: { name: template, language: { code: lang }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`WhatsApp API responded ${res.status}`);
    },
  };
}
