/**
 * BizBot Ai — WhatsApp Business Cloud API Client
 *
 * Sends and manages WhatsApp messages via the Meta Business Cloud API.
 * Uses per-business credentials stored in the businesses table.
 */

import { createClient } from '@/lib/supabase/server'

const WHATSAPP_API_BASE = process.env.WHATSAPP_API_URL || 'https://graph.facebook.com/v18.0'

// ---------------------------------------------------------------------------
// Rate Limiter
// ---------------------------------------------------------------------------

interface RateLimiterEntry {
  messageCount: number
  windowStart: number
}

const rateLimiters = new Map<string, RateLimiterEntry>()

async function checkRateLimit(phoneNumberId: string): Promise<void> {
  const now = Date.now()
  let entry = rateLimiters.get(phoneNumberId)

  if (!entry || now - entry.windowStart > 1000) {
    entry = { messageCount: 0, windowStart: now }
    rateLimiters.set(phoneNumberId, entry)
  }

  if (entry.messageCount >= 70) {
    throw new RateLimitError('WhatsApp rate limit approaching (70 msg/sec)')
  }

  entry.messageCount++
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SendMessageOptions {
  to: string
  message: string
  businessId: string
  type?: 'text' | 'template'
  templateName?: string
  templateParams?: string[]
}

export interface SendMessageResult {
  success: boolean
  messageId?: string
  status?: string
  error?: string
}

export interface WhatsAppBusinessCredentials {
  phoneNumberId: string
  accessToken: string
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

/**
 * Fetch WhatsApp credentials for a business from the database.
 */
export async function getWhatsAppCredentials(
  businessId: string
): Promise<WhatsAppBusinessCredentials | null> {
  const supabase = await createClient()

  const { data } = await supabase
    .from('businesses')
    .select('whatsapp_phone_number_id, whatsapp_api_key')
    .eq('id', businessId)
    .single()

  if (!data?.whatsapp_phone_number_id || !data?.whatsapp_api_key) {
    return null
  }

  return {
    phoneNumberId: data.whatsapp_phone_number_id,
    accessToken: data.whatsapp_api_key,
  }
}

/**
 * Send a text message via WhatsApp Business Cloud API.
 */
export async function sendTextMessage(
  options: SendMessageOptions
): Promise<SendMessageResult> {
  const { to, message, businessId, type = 'text' } = options

  try {
    const credentials = await getWhatsAppCredentials(businessId)
    if (!credentials) {
      return {
        success: false,
        error: 'WhatsApp not configured for this business',
      }
    }

    await checkRateLimit(credentials.phoneNumberId)

    const url = `${WHATSAPP_API_BASE}/${credentials.phoneNumberId}/messages`

    let body: Record<string, unknown>

    if (type === 'template' && options.templateName) {
      body = {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: options.templateName,
          language: { code: 'en' },
          components: options.templateParams
            ? [{ type: 'body', parameters: options.templateParams.map((p) => ({ type: 'text', text: p })) }]
            : [],
        },
      }
    } else {
      body = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { preview_url: false, body: message },
      }
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${credentials.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('[WhatsApp] API error:', data)
      return {
        success: false,
        error: data?.error?.message || `HTTP ${response.status}`,
      }
    }

    return {
      success: true,
      messageId: data.messages?.[0]?.id,
      status: 'sent',
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[WhatsApp] Send error:', message)
    return { success: false, error: message }
  }
}

/**
 * Verify WhatsApp webhook (used in GET /api/whatsapp/webhook).
 */
export function verifyWebhook(
  mode: string | null,
  verifyToken: string | null,
  challenge: string | null
): string | null {
  const expectedToken = process.env.WHATSAPP_ACCESS_TOKEN || 'bizbot-verify-token'

  if (mode === 'subscribe' && verifyToken === expectedToken && challenge) {
    return challenge
  }

  return null
}

// ---------------------------------------------------------------------------
// Error
// ---------------------------------------------------------------------------

export class RateLimitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RateLimitError'
  }
}
