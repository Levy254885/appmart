export type PageFacts = "shipping" | "payments" | "contact";
export const PAGE_DEFS: ReadonlyArray<{ slug: string; title: string; facts?: PageFacts }> = [
  { slug: "about", title: "About us" },
  { slug: "contact", title: "Contact us", facts: "contact" },
  { slug: "faq", title: "Frequently asked questions" },
  { slug: "shipping-policy", title: "Shipping policy", facts: "shipping" },
  { slug: "returns-refunds", title: "Returns and refunds policy" },
  { slug: "privacy", title: "Privacy policy" },
  { slug: "terms", title: "Terms and conditions" },
  { slug: "payment-information", title: "Payment information", facts: "payments" },
  { slug: "support", title: "Customer support", facts: "contact" },
];
export const pageDef = (slug: string) => PAGE_DEFS.find((p) => p.slug === slug);

const NOTE = "NOTE: starter text. Replace everything in [square brackets] with your real details, delete anything that does not apply, and have the final text reviewed by a qualified professional before publishing.";

/**
 * Starting points for the admin editor. They are never published automatically and contain no invented
 * company details, guarantees or deadlines: every business-specific fact is a [bracketed] placeholder.
 */
export const PAGE_TEMPLATES: Record<string, string> = {
  about: `${NOTE}\n\n## Who we are\n\n[Describe your store: what you sell and who you serve.]\n\n## How we work\n\nOrders are fulfilled with the help of our suppliers. Delivery times shown at checkout are estimates and depend on the destination.\n\n## Contact\n\n[Add how customers can reach you, or point to the Contact page.]`,
  faq: `${NOTE}\n\n## How do I place an order?\n\nAdd items to your cart, sign in or create an account, enter your delivery address, choose a delivery option and pay securely through Paystack.\n\n## How can I pay?\n\nThe payment methods available to you are shown at checkout.\n\n## How do I track my order?\n\nSign in, open My orders, and select your order to see its status and tracking details.\n\n## Can I return an item?\n\n[Summarise your returns policy and link to it.]\n\n## How do I contact you?\n\n[Add your support hours and channels.]`,
  "shipping-policy": `${NOTE}\n\n## Delivery\n\nWe deliver only to the destinations and with the delivery methods listed below. Estimated delivery times start when your order is dispatched.\n\n## Processing time\n\n[State how long you typically need to prepare and dispatch an order.]\n\n## Customs, duties and taxes\n\n[State who is responsible for import duties and taxes on international orders.]\n\n## Problems with delivery\n\n[Explain what customers should do if an order is late, damaged or missing.]`,
  "returns-refunds": `${NOTE}\n\n## Returning an item\n\n[State your return window, the condition items must be in, which items cannot be returned, and who pays return shipping.]\n\n## How to start a return\n\n[Explain the steps, e.g. contact support with your order number.]\n\n## Refunds\n\nApproved refunds are sent to the original payment method. [State how long you expect refunds to take.]\n\n## Damaged or wrong items\n\n[Explain how to report them and what you will do.]`,
  privacy: `${NOTE}\n\n## Who we are\n\n[Business name, address and contact email for privacy questions.]\n\n## What we collect\n\n- Account details: name, email, phone number, saved addresses.\n- Order details: items, delivery address, payment status and references.\n- Messages we send you about your orders.\n- With your consent only: analytics and advertising measurement data.\n\n## How we use it\n\n- To process and deliver orders and give you support.\n- To send order emails, such as confirmations and delivery updates.\n- To improve the store, where you have agreed to analytics.\n\n## Payments\n\nCard and mobile money payments are handled by Paystack. We do not store your card details.\n\n## Service providers\n\nWe use providers for hosting, database and sign-in, image delivery, email and payments, and they process data on our behalf. [List them accurately and where they process data.]\n\n## Cookies and analytics\n\nWe load analytics and advertising tags only if you accept them in the cookie banner. You can change your choice at any time using Cookie settings in the footer.\n\n## Your rights\n\n[Describe the rights that apply where you operate and how to exercise them, and how long you keep data.]`,
  terms: `${NOTE}\n\n## About these terms\n\n[Business name and details.] By placing an order you agree to these terms.\n\n## Orders and prices\n\nPrices are shown in the currency of the product. An order is confirmed only after your payment is confirmed. [State when you may cancel or refuse an order.]\n\n## Delivery\n\nSee the Shipping policy. Delivery times are estimates.\n\n## Returns and refunds\n\nSee the Returns and refunds policy.\n\n## Accounts\n\nKeep your login details secure. [State account suspension rules.]\n\n## Liability\n\n[State your liability terms. This section must be reviewed by a qualified professional.]\n\n## Governing law\n\n[State the governing law and where disputes are handled.]`,
  contact: `Our team is happy to help with orders, deliveries and returns.\n\n[Add support hours and expected reply times, if you want to state them.]`,
  support: `Need help with an order? Have your order number ready (you can find it under My orders).\n\n[Add support hours and expected reply times, if you want to state them.]`,
  "payment-information": `Payments are processed securely by Paystack. We never see or store your full card details.\n\n[Add anything else customers should know, e.g. how refunds are paid.]`,
};
