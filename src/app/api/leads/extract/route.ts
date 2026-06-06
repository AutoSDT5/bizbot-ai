/**
 * POST /api/leads/extract
 *
 * Extract and save a lead from a conversation.
 * Can be called manually from the dashboard or triggered by the chatbot pipeline.
 */

import { NextRequest, NextResponse } from 'next/server'
import { saveLeadFromConversation } from '@/lib/ai/leads'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { business_id, conversation_id } = body

    if (!business_id || !conversation_id) {
      return NextResponse.json(
        { error: 'Missing required fields: business_id, conversation_id' },
        { status: 400 }
      )
    }

    const lead = await saveLeadFromConversation(business_id, conversation_id)

    // lead is null when no lead was detected or confidence was too low
    return NextResponse.json(
      {
        lead: lead
          ? {
              name: lead.name,
              phone: lead.phone,
              email: lead.email,
              interest: lead.interest,
              confidence: lead.confidence,
              message_preview: lead.message_preview,
            }
          : null,
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('[Leads/Extract] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}