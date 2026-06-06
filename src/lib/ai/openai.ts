/**
 * BizBot Ai — OpenAI Chat Completion Service
 *
 * Core AI engine for chatbot responses. Handles message processing,
 * retry logic with exponential backoff, and structured response parsing.
 */

import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export interface AIResponse {
  reply: string
  is_lead: boolean
  booking_intent: boolean
  booking_data: BookingData | null
}

export interface BookingData {
  date: string   // "YYYY-MM-DD"
  time_slot: string // "HH:MM"
  service: string
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/**
 * Call OpenAI chat completion with retry logic and timeout.
 */
export async function getChatCompletion(
  messages: ChatMessage[],
  options?: {
    maxRetries?: number
    timeout?: number
    temperature?: number
    maxTokens?: number
  }
): Promise<AIResponse> {
  const maxRetries = options?.maxRetries ?? 2
  const timeout = options?.timeout ?? 15000
  const temperature = options?.temperature ?? 0.3
  const maxTokens = options?.maxTokens ?? 500

  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const completion = await openai.chat.completions.create(
        {
          model: 'gpt-4o-mini',
          messages,
          temperature,
          max_tokens: maxTokens,
          top_p: 0.95,
          frequency_penalty: 0.3,
          presence_penalty: 0.2,
        },
        { signal: controller.signal }
      )

      clearTimeout(timeoutId)

      const content = completion.choices[0]?.message?.content?.trim()
      if (!content) {
        return {
          reply: "I'm not sure how to respond to that. Could you rephrase your question?",
          is_lead: false,
          booking_intent: false,
          booking_data: null,
        }
      }

      return parseAIResponse(content)
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
  }

  // All retries exhausted
  console.error('[OpenAI] All retries exhausted:', lastError?.message)

  // Check for common errors
  if (lastError?.message?.includes('abort') || lastError?.message?.includes('timeout')) {
    return {
      reply: "I'm sorry, I'm having trouble connecting right now. Please try again shortly.",
      is_lead: false,
      booking_intent: false,
      booking_data: null,
    }
  }

  if (lastError?.message?.includes('401') || lastError?.message?.includes('unauthorized')) {
    return {
      reply: 'The AI service is not properly configured. Please contact the business owner.',
      is_lead: false,
      booking_intent: false,
      booking_data: null,
    }
  }

  if (lastError?.message?.includes('rate limit') || lastError?.message?.includes('429')) {
    return {
      reply: "I'm receiving too many requests right now. Please wait a moment and try again.",
      is_lead: false,
      booking_intent: false,
      booking_data: null,
    }
  }

  return {
    reply: "I'm sorry, I encountered an error. Please try again later.",
    is_lead: false,
    booking_intent: false,
    booking_data: null,
  }
}

/**
 * Parse AI response string into structured AIResponse object.
 *
 * The AI is instructed to return JSON with { reply, flags: { is_lead, booking_intent, booking_data } }
 * But we also support legacy format where __LEAD_DETECTED__ and __BOOKING__ are inline flags.
 */
function parseAIResponse(content: string): AIResponse {
  // Try direct JSON parse first
  try {
    const parsed = JSON.parse(content)

    // Format 1: { reply, flags: { is_lead, booking_intent, booking_data } }
    if (parsed.reply !== undefined && parsed.flags !== undefined) {
      return {
        reply: parsed.reply,
        is_lead: parsed.flags.is_lead ?? false,
        booking_intent: parsed.flags.booking_intent ?? false,
        booking_data: parsed.flags.booking_data ?? null,
      }
    }

    // Format 2: { reply, is_lead, booking_intent, booking_data }
    if (parsed.reply !== undefined) {
      return {
        reply: parsed.reply,
        is_lead: parsed.is_lead ?? false,
        booking_intent: parsed.booking_intent ?? false,
        booking_data: parsed.booking_data ?? null,
      }
    }
  } catch {
    // Not valid JSON — try inline flag parsing
  }

  // Fallback: extract reply text and check for inline flags
  let reply = content

  // Remove the __LEAD_DETECTED__ flag
  const isLead = content.includes('__LEAD_DETECTED__')
  reply = reply.replace(/__LEAD_DETECTED__/g, '')

  // Extract __BOOKING__ data
  const bookingMatch = content.match(/__BOOKING__\{([^}]+)\}/)
  let bookingIntent = false
  let bookingData: BookingData | null = null

  if (bookingMatch) {
    bookingIntent = true
    try {
      const raw = `{${bookingMatch[1]}}`
      const parsed = JSON.parse(raw)
      bookingData = {
        date: parsed.date || '',
        time_slot: parsed.time_slot || parsed.time || '',
        service: parsed.service || '',
      }
    } catch {
      // Malformed booking data — ignore
    }
    reply = reply.replace(/__BOOKING__\{[^}]+\}/g, '')
  }

  return {
    reply: reply.trim(),
    is_lead: isLead,
    booking_intent: bookingIntent,
    booking_data: bookingData,
  }
}