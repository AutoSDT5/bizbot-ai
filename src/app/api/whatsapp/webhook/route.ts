/**
 * GET /api/whatsapp/webhook  —  Verification (Meta setup)
 * POST /api/whatsapp/webhook —  Inbound WhatsApp message handler
 *
 * Receives incoming WhatsApp messages from Meta's Cloud API,
 * processes them through the AI engine, and sends responses back.
 */

import { NextRequest, NextResponse } from 'next/server'
import { verifyWebhook } from '@/lib/whatsapp/client'
import { getChatCompletion } from '@/lib/ai/openai'
import { buildContextForBusiness } from '@/lib/ai/context'
import { saveLeadFromConversation } from '@/lib/ai/leads'
import { sendTextMessage } from '@/lib/whatsapp/client'
import { createClient } from '@/lib/supabase/server'
import { v4 as uuidv4 } from 'uuid'

/**
 * GET — Webhook verification (called by Meta during setup).
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const mode = searchParams.get('hub.mode')
  const token = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  const result = verifyWebhook(mode, token, challenge)

  if (result) {
    return new NextResponse(result, { status: 200 })
  }

  return new NextResponse('Forbidden', { status: 403 })
}

/**
 * POST — Receive inbound WhatsApp messages.
 */
export async function POST(request: NextRequest) {
  try {
    const payload = await request.json()

    // Validate it's a WhatsApp business account event
    if (payload.object !== 'whatsapp_business_account') {
      return NextResponse.json({ status: 'ignored' }, { status: 200 })
    }

    let messageCount = 0

    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        const value = change.value

        // Handle status updates (sent, delivered, read, failed)
        if (value.statuses) {
          for (const status of value.statuses) {
            await handleStatusUpdate(status)
          }
          continue
        }

        // Handle inbound messages
        if (value.messages && value.metadata) {
          const phoneNumberId = value.metadata.phone_number_id

          for (const msg of value.messages || []) {
            messageCount++
            await processIncomingMessage(msg, phoneNumberId, value.contacts)
          }
        }
      }
    }

    return NextResponse.json(
      { status: 'received', message_count: messageCount },
      { status: 200 }
    )
  } catch (error) {
    console.error('[WhatsApp/Webhook] Error:', error)
    // Always return 200 to Meta so they don't retry
    return NextResponse.json({ status: 'error' }, { status: 200 })
  }
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

interface WhatsAppMessage {
  from: string
  id: string
  timestamp: string
  type: string
  text?: { body: string }
}

interface WhatsAppContact {
  profile: { name: string }
  wa_id: string
}

/**
 * Process an incoming WhatsApp message through the AI engine.
 */
async function processIncomingMessage(
  msg: WhatsAppMessage,
  phoneNumberId: string,
  contacts?: WhatsAppContact[]
) {
  // Only handle text messages for now
  if (msg.type !== 'text' || !msg.text?.body) {
    console.log('[WhatsApp] Skipping non-text message:', msg.type)
    return
  }

  const customerPhone = msg.from
  const customerName = contacts?.[0]?.profile?.name || null
  const messageText = msg.text.body

  // Find business by WhatsApp phone number ID
  const supabase = await createClient()
  const { data: business } = await supabase
    .from('businesses')
    .select('id')
    .eq('whatsapp_phone_number_id', phoneNumberId)
    .single()

  if (!business) {
    console.error(`[WhatsApp] No business found for phone_number_id: ${phoneNumberId}`)
    return
  }

  const businessId = business.id
  const sessionId = `wa_${customerPhone}`

  try {
    // Build context
    const context = await buildContextForBusiness(businessId)

    // Call OpenAI
    const aiResponse = await getChatCompletion([
      { role: 'system', content: context.systemPrompt },
      { role: 'user', content: messageText },
    ])

    // Log conversation
    await supabase.from('chat_logs').insert({
      business_id: businessId,
      customer_phone: customerPhone,
      session_id: sessionId,
      message: messageText,
      response: aiResponse.reply,
      source: 'whatsapp',
      intent: aiResponse.booking_intent
        ? 'appointment'
        : aiResponse.is_lead
          ? 'lead'
          : 'general',
    })

    // Handle lead detection
    if (aiResponse.is_lead) {
      saveLeadFromConversation(businessId, sessionId, 'whatsapp').catch((err) =>
        console.error('[WhatsApp] Error saving lead:', err)
      )
    }

    // Handle appointment booking
    if (aiResponse.booking_intent && aiResponse.booking_data) {
      await supabase.from('appointments').insert({
        business_id: businessId,
        customer_name: customerName || 'WhatsApp Customer',
        customer_phone: customerPhone,
        service: aiResponse.booking_data.service,
        date: aiResponse.booking_data.date,
        time_slot: aiResponse.booking_data.time_slot,
        status: 'confirmed',
        notes: `Booked via WhatsApp chat`,
      })
    }

    // Send response back via WhatsApp
    const result = await sendTextMessage({
      to: customerPhone,
      message: aiResponse.reply,
      businessId,
    })

    if (!result.success) {
      console.error('[WhatsApp] Failed to send response:', result.error)
    }
  } catch (error) {
    console.error('[WhatsApp] Error processing message:', error)

    // Send fallback error message
    await sendTextMessage({
      to: customerPhone,
      message: "I'm sorry, I encountered an error processing your message. Please try again later.",
      businessId,
    }).catch((e) => console.error('[WhatsApp] Fallback send failed:', e))
  }
}

/**
 * Handle message status updates from WhatsApp.
 */
async function handleStatusUpdate(status: {
  id: string
  status: string
  timestamp: string
  recipient_id: string
  errors?: Array<{ title: string; message: string }>
}) {
  if (status.status === 'failed') {
    console.error('[WhatsApp] Message delivery failed:', {
      messageId: status.id,
      recipient: status.recipient_id,
      errors: status.errors,
    })
  }
}