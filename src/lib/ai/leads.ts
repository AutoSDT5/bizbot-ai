/**
 * BizBot Ai — Lead Extraction Service
 *
 * Extracts lead information from chatbot conversations.
 * When the AI flags is_lead in a response, this service parses
 * the chat history to extract structured lead data.
 */

import { createClient } from '@/lib/supabase/server'

export interface ExtractedLead {
  name: string | null
  phone: string | null
  email: string | null
  interest: string
  confidence: number
  message_preview: string
}

/**
 * Extract a lead from a conversation by analyzing the chat history.
 * Uses regex extraction on messages to find contact details and intent.
 */
export async function extractLeadFromConversation(
  businessId: string,
  conversationId: string
): Promise<ExtractedLead | null> {
  const supabase = await createClient()

  // Fetch recent chat logs for this session
  const { data: logs } = await supabase
    .from('chat_logs')
    .select('message, response, created_at')
    .eq('business_id', businessId)
    .eq('session_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(20)

  if (!logs || logs.length === 0) return null

  // Extract info from all messages
  const allText = logs.map((l) => `${l.message} ${l.response}`).join(' ')

  const lead: ExtractedLead = {
    name: extractName(allText),
    phone: extractPhone(allText),
    email: extractEmail(allText),
    interest: extractInterest(allText),
    confidence: calculateConfidence(allText),
    message_preview: logs[0]?.message?.substring(0, 100) || '',
  }

  // Only return if there's reasonable confidence
  if (lead.confidence < 0.3) return null

  return lead
}

/**
 * Extract and save a lead to the database.
 * Returns the saved lead or null if no lead detected.
 */
export async function saveLeadFromConversation(
  businessId: string,
  conversationId: string,
  source: 'chat' | 'whatsapp' = 'chat'
): Promise<ExtractedLead | null> {
  const lead = await extractLeadFromConversation(businessId, conversationId)
  if (!lead) return null

  const supabase = await createClient()

  await supabase.from('leads').insert({
    business_id: businessId,
    customer_name: lead.name,
    customer_phone: lead.phone || conversationId.substring(0, 20),
    email: lead.email,
    source,
    message: lead.message_preview,
    status: 'new',
    notes: `Extracted from conversation ${conversationId} (confidence: ${lead.confidence})`,
  })

  return lead
}

// ---------------------------------------------------------------------------
// Extraction helpers (regex-based)
// ---------------------------------------------------------------------------

function extractName(text: string): string | null {
  // Look for common patterns: "My name is X", "I'm X", "call me X"
  const patterns = [
    /(?:my name is|my name's|i am|i'm|call me)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
    /(?:name[:\s]+)([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) return match[1].trim()
  }

  return null
}

function extractPhone(text: string): string | null {
  // South African and international phone patterns
  const patterns = [
    /(?:\+?27|0)[\s.-]?[1-9]\d{1,2}[\s.-]?\d{3}[\s.-]?\d{4}/,
    /(?:\+?\d{1,3})[\s.-]?\(?\d{1,4}\)?[\s.-]?\d{1,4}[\s.-]?\d{1,4}/,
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) return match[0].replace(/[\s.-]/g, '')
  }

  return null
}

function extractEmail(text: string): string | null {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)
  return match ? match[0] : null
}

function extractInterest(text: string): string {
  // Extract what they're asking about
  const interestPatterns = [
    /(?:interested in|looking for|want to|need|asking about|inquire about|regarding)\s+(.+?)(?:\.|,|!|\?|$)/i,
    /(?:price|cost|quote|estimate|how much)\s+(?:of|for|is|does|are)\s+(.+?)(?:\.|,|\?|$)/i,
  ]

  for (const pattern of interestPatterns) {
    const match = text.match(pattern)
    if (match) return match[1].trim()
  }

  // Fallback: return the most recent customer message
  const sentences = text.split(/[.!?]+/)
  return sentences[sentences.length - 1]?.trim()?.substring(0, 100) || 'General inquiry'
}

function calculateConfidence(text: string): number {
  let score = 0

  // Name provided
  if (extractName(text)) score += 0.3
  // Phone provided
  if (extractPhone(text)) score += 0.4
  // Email provided
  if (extractEmail(text)) score += 0.3

  // Buying intent signals
  const intentSignals = [
    'buy', 'purchase', 'order', 'price', 'cost', 'quote', 'estimate',
    'interested in', 'looking for', 'sign up', 'subscribe', 'booking',
    'appointment', 'how much', 'want this', 'need this',
  ]

  for (const signal of intentSignals) {
    if (text.toLowerCase().includes(signal)) {
      score += 0.1
    }
  }

  return Math.min(score, 1.0)
}
