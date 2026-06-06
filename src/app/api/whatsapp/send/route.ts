/**
 * POST /api/whatsapp/send
 *
 * Send an outbound WhatsApp message to a customer.
 * Uses the business's WhatsApp credentials from the database.
 */

import { NextRequest, NextResponse } from 'next/server'
import { sendTextMessage } from '@/lib/whatsapp/client'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { to, message, business_id, type, template_name, template_params } = body

    // Validate required fields
    if (!to || !message || !business_id) {
      return NextResponse.json(
        { error: 'Missing required fields: to, message, business_id' },
        { status: 400 }
      )
    }

    // Validate phone number format (basic)
    const cleanPhone = to.replace(/[\s\-\+]/g, '')
    if (!/^\d{10,15}$/.test(cleanPhone) && !/^\+?\d{10,15}$/.test(to.replace(/[\s\-]/g, ''))) {
      return NextResponse.json(
        { error: 'Invalid phone number format' },
        { status: 400 }
      )
    }

    const result = await sendTextMessage({
      to,
      message,
      businessId: business_id,
      type: type || 'text',
      templateName: template_name,
      templateParams: template_params,
    })

    if (!result.success) {
      // Check for specific errors
      if (result.error?.includes('not configured')) {
        return NextResponse.json(
          { error: result.error },
          { status: 404 }
        )
      }

      if (result.error?.includes('rate limit')) {
        return NextResponse.json(
          { error: result.error },
          { status: 429 }
        )
      }

      return NextResponse.json(
        { error: result.error || 'Failed to send message' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        success: true,
        message_id: result.messageId,
        status: result.status,
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('[WhatsApp/Send] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}