/**
 * POST /api/chat/train
 *
 * Train/re-train the chatbot for a business. Validates that the business
 * has at least some FAQs, products, or services configured, then
 * invalidates the context cache so the next message rebuilds fresh.
 */

import { NextRequest, NextResponse } from 'next/server'
import { buildContextForBusiness, invalidateContextCache } from '@/lib/ai/context'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { business_id } = body

    if (!business_id) {
      return NextResponse.json(
        { error: 'Missing required field: business_id' },
        { status: 400 }
      )
    }

    // Check that business exists and has data
    let stats = { faqCount: 0, productCount: 0, serviceCount: 0, hasWhatsApp: false }
    let contextSize = 0

    try {
      // Invalidate cache first so we rebuild fresh
      invalidateContextCache(business_id)

      const context = await buildContextForBusiness(business_id, { useCache: false })
      stats = context.stats
      contextSize = context.systemPrompt.length
    } catch (err) {
      if (err instanceof Error && err.name === 'ConfigError') {
        return NextResponse.json(
          { error: 'Business not found' },
          { status: 404 }
        )
      }
      throw err
    }

    // Check if there's training data
    if (stats.faqCount === 0 && stats.productCount === 0 && stats.serviceCount === 0) {
      const supabase = await createClient()
      const { data: business } = await supabase
        .from('businesses')
        .select('name')
        .eq('id', business_id)
        .single()

      return NextResponse.json(
        {
          success: true,
          message: `Chatbot initialized for "${business?.name || 'Unknown'}" but no FAQs, products, or services configured yet. The bot will give general responses.`,
          context_size: contextSize,
          stats,
          last_trained_at: new Date().toISOString(),
        },
        { status: 200 }
      )
    }

    return NextResponse.json(
      {
        success: true,
        message: `Chatbot trained successfully with ${stats.faqCount} FAQs, ${stats.productCount} products, ${stats.serviceCount} services`,
        context_size: contextSize,
        stats,
        last_trained_at: new Date().toISOString(),
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('[Chat/Train] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}