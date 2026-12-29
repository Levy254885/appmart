// Pure email templates: no server imports, so they can be unit-tested. All dynamic values are HTML-escaped.
export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const money = (n: number, cur: string) => {
  try { return new Intl.NumberFormat("en", { style: "currency", currency: cur }).format(n); } catch { return `${cur} ${n.toFixed(2)}`; }
};

export interface EmailBrand { name: string; url: string; supportEmail?: string }
export interface Email { subject: string; html: string; text: string }
export interface OrderLike {
  id: string;
  orderNumber: string;
  customer: { name: string };
  items: Array<{ name: string; qty: number; unitPrice: number; lineTotal: number; attributes?: Record<string, string> }>;
  subtotal: number; discount: number; shippingFee: number; total: number; currency: string;
  shipping: { city: string; country: string; method: { name: string; minDays: number; maxDays: number } };
  tracking?: { courier: string; trackingNumber: string };
}

function layout(b: EmailBrand, heading: string, inner: string, preheader: string): string {
  return `<!doctype html><html><body style="margin:0;background:#F5F5F5;font-family:Inter,Arial,sans-serif;color:#242424">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:6px;overflow:hidden">
<tr><td style="background:#F47B20;color:#fff;padding:16px 24px;font-size:20px;font-weight:700">${esc(b.name)}</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:20px">${esc(heading)}</h1>${inner}</td></tr>
<tr><td style="padding:16px 24px;background:#F5F5F5;font-size:12px;color:#777">${b.supportEmail ? `Questions? Reply or write to ${esc(b.supportEmail)}.` : "Questions? Reply to this email."}</td></tr>
</table></td></tr></table></body></html>`;
}

const p = (s: string) => `<p style="margin:0 0 12px;line-height:1.5">${s}</p>`;
const btn = (href: string, label: string) => `<p style="margin:16px 0"><a href="${esc(href)}" style="background:#F47B20;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:700;display:inline-block">${esc(label)}</a></p>`;

function orderTable(o: OrderLike): string {
  const rows = o.items.map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(i.name)}${i.attributes ? ` <span style="color:#777">(${esc(Object.values(i.attributes).join(" / "))})</span>` : ""} × ${i.qty}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #eee">${esc(money(i.lineTotal, o.currency))}</td></tr>`).join("");
  const line = (l: string, v: string, bold = false) => `<tr><td style="padding:4px 0;${bold ? "font-weight:700" : ""}">${esc(l)}</td><td align="right" style="${bold ? "font-weight:700" : ""}">${esc(v)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:8px 0">${rows}${line("Subtotal", money(o.subtotal, o.currency))}${o.discount > 0 ? line("Discount", `-${money(o.discount, o.currency)}`) : ""}${line(`Shipping (${o.shipping.method.name})`, o.shippingFee === 0 ? "Free" : money(o.shippingFee, o.currency))}${line("Total", money(o.total, o.currency), true)}</table>`;
}
const orderText = (o: OrderLike) => [...o.items.map((i) => `- ${i.name} x${i.qty}: ${money(i.lineTotal, o.currency)}`), `Total: ${money(o.total, o.currency)}`].join("\n");
const orderUrl = (b: EmailBrand, o: OrderLike) => `${b.url.replace(/\/$/, "")}/account/orders/${o.id}`;

export function welcomeEmail(b: EmailBrand, name: string): Email {
  const first = name.split(" ")[0] || "there";
  return {
    subject: `Welcome to ${b.name}`,
    html: layout(b, `Welcome, ${first}!`, p("Your account is ready. You can save favourites, check out faster and track your orders.") + btn(b.url, "Start shopping"), "Your account is ready"),
    text: `Welcome to ${b.name}, ${first}! Your account is ready: ${b.url}`,
  };
}

export function orderPaidEmail(b: EmailBrand, o: OrderLike): Email {
  return {
    subject: `Order ${o.orderNumber} confirmed`,
    html: layout(b, "Thank you, your payment was received", p(`Hi ${esc(o.customer.name)}, we have confirmed your payment for order <b>${esc(o.orderNumber)}</b> and are preparing it.`) + orderTable(o) + p(`Delivering to ${esc(o.shipping.city)}, ${esc(o.shipping.country)}. Estimated ${o.shipping.method.minDays}-${o.shipping.method.maxDays} days after dispatch.`) + btn(orderUrl(b, o), "View your order"), `Order ${o.orderNumber} confirmed`),
    text: `Hi ${o.customer.name}, payment received for order ${o.orderNumber}.\n${orderText(o)}\nView: ${orderUrl(b, o)}`,
  };
}

export function orderDispatchedEmail(b: EmailBrand, o: OrderLike): Email {
  const t = o.tracking ? p(`Courier: <b>${esc(o.tracking.courier)}</b><br>Tracking number: <b>${esc(o.tracking.trackingNumber)}</b>`) : "";
  return {
    subject: `Order ${o.orderNumber} is on its way`,
    html: layout(b, "Your order is on its way", p(`Hi ${esc(o.customer.name)}, order <b>${esc(o.orderNumber)}</b> has been dispatched.`) + t + btn(orderUrl(b, o), "Track your order"), `Order ${o.orderNumber} dispatched`),
    text: `Order ${o.orderNumber} is on its way.${o.tracking ? ` ${o.tracking.courier} ${o.tracking.trackingNumber}.` : ""}\n${orderUrl(b, o)}`,
  };
}

export function orderDeliveredEmail(b: EmailBrand, o: OrderLike): Email {
  return {
    subject: `Order ${o.orderNumber} delivered`,
    html: layout(b, "Your order was delivered", p(`Hi ${esc(o.customer.name)}, order <b>${esc(o.orderNumber)}</b> is marked as delivered. We would love to hear what you think: you can review your items from your order page.`) + btn(orderUrl(b, o), "Review your items"), `Order ${o.orderNumber} delivered`),
    text: `Order ${o.orderNumber} was delivered. Review your items: ${orderUrl(b, o)}`,
  };
}

export function refundEmail(b: EmailBrand, o: OrderLike, amount: number, full: boolean): Email {
  const when = "Banks and mobile money providers usually need a few days to show it.";
  return {
    subject: `Refund processed for order ${o.orderNumber}`,
    html: layout(b, "Your refund was processed", p(`Hi ${esc(o.customer.name)}, we refunded <b>${esc(money(amount, o.currency))}</b> for order <b>${esc(o.orderNumber)}</b>${full ? "" : " (partial refund)"}. ${when}`) + btn(orderUrl(b, o), "View your order"), `Refund for ${o.orderNumber}`),
    text: `We refunded ${money(amount, o.currency)} for order ${o.orderNumber}. ${when}`,
  };
}

export function passwordResetEmail(b: EmailBrand, link: string): Email {
  return {
    subject: `Reset your ${b.name} password`,
    html: layout(b, "Reset your password", p("We received a request to reset your password. This link expires soon.") + btn(link, "Choose a new password") + p("If you did not ask for this, you can ignore this email; your password will not change."), "Reset your password"),
    text: `Reset your ${b.name} password: ${link}\nIf you did not ask for this, ignore this email.`,
  };
}
