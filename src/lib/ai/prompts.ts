/**
 * BizBot Ai — System Prompt Templates
 *
 * All prompt templates for the AI chatbot. These are assembled
 * dynamically per business with their FAQs, products, and services.
 */

export interface BusinessContextData {
  name: string
  description: string | null
  industry: string | null
  contact_phone: string | null
  contact_email: string | null
  address: string | null
}

export interface FaqData {
  question: string
  answer: string
}

export interface ProductData {
  name: string
  description: string | null
  price: number | null
  category: string | null
}

export interface ServiceData {
  name: string
  description: string | null
  price: number | null
  duration_minutes: number | null
}

/**
 * Build the complete system prompt for a business.
 */
export function buildSystemPrompt(params: {
  business: BusinessContextData
  faqs: FaqData[]
  products: ProductData[]
  services: ServiceData[]
}): string {
  const { business, faqs, products, services } = params

  const businessInfo = formatBusinessInfo(business)
  const productsAndServices = formatProductsAndServices(products, services)
  const faqsAsFewShot = formatFAQsAsFewShot(faqs)

  return `
You are an AI customer service assistant for "${business.name}".

## Business Information
${businessInfo}

## Your Role
- Answer customer questions about ${business.name}'s products, services, and policies.
- Be friendly, helpful, and professional. Use a warm conversational tone.
- If you don't know something, say so honestly — don't make up information.
- Keep responses concise but complete. Use emojis occasionally for warmth.

## Products & Services
${productsAndServices}

## Frequently Asked Questions
${faqsAsFewShot}

## Lead Detection Rules
IMPORTANT: You MUST flag a lead when a customer:
1. Asks about pricing, costs, or fees
2. Says they want to buy, order, or purchase
3. Asks to speak to a human/sales person
4. Provides their contact details (email, phone) unprompted
5. Asks for a quote or estimate
6. Shows strong buying intent (e.g., "I need this right now")

When you detect a lead, set is_lead: true in the response JSON.

## Appointment Booking Rules
IMPORTANT: When a customer wants to book an appointment, you MUST:
1. Ask for: preferred date, preferred time, and which service they want
2. Collect ALL three pieces of info before confirming
3. When all info is collected, set booking_intent: true and include booking_data object

## Response Format
Return a JSON object with this exact structure:
{
  "reply": "Your friendly response text here",
  "flags": {
    "is_lead": false,
    "booking_intent": false,
    "booking_data": null
  }
}

If a lead is detected, set "is_lead": true.
If booking info is collected, set "booking_intent": true and "booking_data": { "date": "YYYY-MM-DD", "time_slot": "HH:MM", "service": "service name" }.
Do NOT include markdown code blocks or any text outside the JSON.
`.trim()
}

/**
 * Build a fallback prompt when no business context is configured.
 */
export function buildFallbackPrompt(business: { name: string; description?: string | null }): string {
  return `
You are a basic AI assistant for "${business.name}".
${business.description ? `About the business: ${business.description}` : ''}

Note: This business has not yet configured their FAQs, products, or services.
Keep responses general and encourage the customer to contact the business directly
for specific information.

Response format: Return a JSON with { "reply": "text", "flags": { "is_lead": false, "booking_intent": false, "booking_data": null } }
`.trim()
}

function formatBusinessInfo(business: BusinessContextData): string {
  return [
    `- Business Name: ${business.name}`,
    business.industry ? `- Business Type: ${business.industry}` : null,
    business.description ? `- Description: ${business.description}` : null,
    business.contact_phone ? `- Contact: ${business.contact_phone}` : null,
    business.contact_email ? `- Email: ${business.contact_email}` : null,
    business.address ? `- Address: ${business.address}` : null,
  ]
    .filter(Boolean)
    .join('\n')
}

function formatProductsAndServices(products: ProductData[], services: ServiceData[]): string {
  const parts: string[] = []

  if (products.length > 0) {
    parts.push('## Products')
    products.forEach((p) => {
      const priceStr = p.price != null ? ` — R${p.price}` : ''
      const catStr = p.category ? ` (${p.category})` : ''
      parts.push(`- ${p.name}: ${p.description || 'No description'}${priceStr}${catStr}`)
    })
  }

  if (services.length > 0) {
    parts.push('')
    parts.push('## Services')
    services.forEach((s) => {
      const priceStr = s.price != null ? ` — R${s.price}` : ''
      const durStr = s.duration_minutes ? ` (${s.duration_minutes} min)` : ''
      parts.push(`- ${s.name}: ${s.description || 'No description'}${priceStr}${durStr}`)
    })
  }

  return parts.join('\n') || 'No products or services configured yet.'
}

function formatFAQsAsFewShot(faqs: FaqData[]): string {
  if (faqs.length === 0) {
    return 'No frequently asked questions configured yet.'
  }

  return faqs
    .map((faq) => `Q: ${faq.question}\nA: ${faq.answer}`)
    .join('\n\n')
}
