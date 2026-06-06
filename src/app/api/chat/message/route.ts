/**
 * POST /api/chat/message
 *
 * Core chatbot endpoint. Takes a customer message, builds context,
 * queries OpenAI, and returns a structured response with lead/booking flags.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getChatCompletion, type AIResponse } from '@/lib/ai/openai'
import { buildContextForBusiness, invalidateContextCache } from '@/lib/ai/context'
import { saveLeadFromConversation } from '@/lib/ai/leads'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { business_id, message, customer_phone, customer_name, conversation_id, source } = body

    // Validate required fields
    if (!business_id || !message) {
      return NextResponse.json(
        { error: 'Missing required fields: business_id, message' },
        { status: 400 }
      )
    }

    if (typeof business_id !== 'string' || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'business_id and message must be strings' },
        { status: 400 }
      )
    }

    if (message.trim().length === 0) {
      return NextResponse.json(
        { error: 'Message cannot be empty' },
        { status: 400 }
      )
    }

    const msgSource: 'whatsapp' | 'dashboard' = source === 'whatsapp' ? 'whatsapp' : 'dashboard'
    const sessionId = conversation_id || uuidv4()

    // Build context
    let systemPrompt: string
    let stats = { faqCount: 0, productCount: 0, serviceCount: 0, hasWhatsApp: false }

    try {
      const context = await buildContextForBusiness(business_id)
      systemPrompt = context.systemPrompt
      stats = context.stats
    } catch (err) {
      if (err instanceof Error && err.name === 'ConfigError') {
        return NextResponse.json(
          { error: 'Business not found' },
          { status: 404 }
        )
      }
      throw err
    }

    // Call OpenAI
    const aiResponse: AIResponse = await getChatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: message },
    ])

    // Log the conversation
    const supabase = await createClient()
    await supabase.from('chat_logs').insert({
      business_id: business_id,
      customer_phone: customer_phone || sessionId,
      session_id: sessionId,
      message: message,
      response: aiResponse.reply,
      source: msgSource,
      intent: aiResponse.booking_intent
        ? 'appointment'
        : aiResponse.is_lead
          ? 'lead'
          : 'general',
    })

    // Handle lead detection
    if (aiResponse.is_lead) {
      // Fire and forget — don't block the response
      saveLeadFromConversation(business_id, sessionId, msgSource).catch((err) =>
        console.error('[Leads] Error saving lead:', err)
      )
    }

    // Build response
    const response: AIResponse & { conversation_id: string; tokens_used: number } = {
      reply: aiResponse.reply,
      is_lead: aiResponse.is_lead,
      booking_intent: aiResponse.booking_intent,
      booking_data: aiResponse.booking_data,
      conversation_id: sessionId,
      tokens_used: estimateTokens(systemPrompt) + estimateTokens(message) + estimateTokens(aiResponse.reply),
    }

    return NextResponse.json(response, { status: 200 })
  } catch (error) {
    console.error('[Chat/Message] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * Rough token estimation (4 chars ≈ 1 token).
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}
