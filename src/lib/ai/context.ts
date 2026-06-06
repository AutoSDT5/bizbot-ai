/**
 * BizBot Ai — Context Builder
 *
 * Assembles business context (FAQs, products, services, business info)
 * into the system prompt template. Uses in-memory caching with TTL
 * to reduce Supabase queries on repeated calls.
 */

import { createClient } from '@/lib/supabase/server'
import {
  buildSystemPrompt,
  buildFallbackPrompt,
  type BusinessContextData,
  type FaqData,
  type ProductData,
  type ServiceData,
} from './prompts'

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

interface CacheEntry {
  prompt: string
  expiresAt: number
}

const contextCache = new Map<string, CacheEntry>()
const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes

function getCached(businessId: string): string | null {
  const entry = contextCache.get(businessId)
  if (entry && entry.expiresAt > Date.now()) return entry.prompt
  contextCache.delete(businessId)
  return null
}

function setCached(businessId: string, prompt: string): void {
  contextCache.set(businessId, { prompt, expiresAt: Date.now() + CACHE_TTL_MS })
}

/** Clear cache for a business (call after context update). */
export function invalidateContextCache(businessId: string): void {
  contextCache.delete(businessId)
}

/** Clear entire cache. */
export function clearContextCache(): void {
  contextCache.clear()
}

// ---------------------------------------------------------------------------
// Context Assembly
// ---------------------------------------------------------------------------

export interface ContextResult {
  systemPrompt: string
  stats: {
    faqCount: number
    productCount: number
    serviceCount: number
    hasWhatsApp: boolean
  }
}

/**
 * Build the system prompt for a business, optionally using cache.
 */
export async function buildContextForBusiness(
  businessId: string,
  options?: { useCache?: boolean }
): Promise<ContextResult> {
  const useCache = options?.useCache ?? true

  // Check cache
  if (useCache) {
    const cached = getCached(businessId)
    if (cached) {
      return { systemPrompt: cached, stats: { faqCount: 0, productCount: 0, serviceCount: 0, hasWhatsApp: false } }
    }
  }

  const supabase = await createClient()

  // 1. Fetch business info
  const { data: business, error: bizError } = await supabase
    .from('businesses')
    .select('name, description, industry, contact_phone, contact_email, address, whatsapp_phone_number_id')
    .eq('id', businessId)
    .single()

  if (bizError || !business) {
    throw new ConfigError(`Business not found: ${businessId}`)
  }

  // 2. Fetch FAQs (limit 50)
  const { data: faqs } = await supabase
    .from('faqs')
    .select('question, answer')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(50)

  // 3. Fetch products
  const { data: products } = await supabase
    .from('products')
    .select('name, description, price, category')
    .eq('business_id', businessId)

  // 4. Fetch services
  const { data: services } = await supabase
    .from('services')
    .select('name, description, price, duration_minutes')
    .eq('business_id', businessId)

  const safeFaqs: FaqData[] = faqs ?? []
  const safeProducts: ProductData[] = products ?? []
  const safeServices: ServiceData[] = services ?? []

  // 5. Build system prompt
  const hasContext = safeFaqs.length > 0 || safeProducts.length > 0 || safeServices.length > 0
  let systemPrompt: string

  if (hasContext) {
    systemPrompt = buildSystemPrompt({
      business: business as BusinessContextData,
      faqs: safeFaqs,
      products: safeProducts,
      services: safeServices,
    })
  } else {
    systemPrompt = buildFallbackPrompt({
      name: business.name,
      description: business.description,
    })
  }

  // Cache it
  setCached(businessId, systemPrompt)

  return {
    systemPrompt,
    stats: {
      faqCount: safeFaqs.length,
      productCount: safeProducts.length,
      serviceCount: safeServices.length,
      hasWhatsApp: !!business.whatsapp_phone_number_id,
    },
  }
}

// ---------------------------------------------------------------------------
// Error
// ---------------------------------------------------------------------------

export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}
