// ============================================================
// BizBot Ai — PayFast Billing Helpers
// ============================================================
// PayFast docs: https://developers.payfast.co.za/
// ============================================================

import crypto from 'crypto'
import { type PlanTier } from '@/lib/types/billing'

// === Configuration ===

interface PayFastConfig {
  merchantId: string
  merchantKey: string
  passphrase: string
  sandbox: boolean
  returnUrl: string
  cancelUrl: string
  notifyUrl: string
}

function getPayFastConfig(): PayFastConfig {
  return {
    merchantId: process.env.PAYFAST_MERCHANT_ID || '',
    merchantKey: process.env.PAYFAST_MERCHANT_KEY || '',
    passphrase: process.env.PAYFAST_PASSPHRASE || '',
    sandbox: process.env.PAYFAST_SANDBOX === 'true',
    returnUrl:
      process.env.PAYFAST_RETURN_URL ||
      `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/dashboard/billing`,
    cancelUrl:
      process.env.PAYFAST_CANCEL_URL ||
      `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/pricing`,
    notifyUrl:
      process.env.PAYFAST_IPN_URL ||
      `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/api/billing/payfast-ipn`,
  }
}

function getBaseUrl(): string {
  const config = getPayFastConfig()
  return config.sandbox
    ? 'https://sandbox.payfast.co.za'
    : 'https://www.payfast.co.za'
}

// === Plan Pricing ===

const PLAN_PRICES: Record<PlanTier, number> = {
  basic: 199,
  pro: 499,
  business: 999,
}

const PLAN_NAMES: Record<PlanTier, string> = {
  basic: 'BizBot Ai - Basic',
  pro: 'BizBot Ai - Pro',
  business: 'BizBot Ai - Business',
}

// === Signature Generation ===

export function buildPayFastSignatureString(
  data: Record<string, string>
): string {
  const keys = Object.keys(data).sort()
  const paramString = keys
    .filter((key) => data[key] !== '' && data[key] !== undefined)
    .map((key) => `${key}=${encodeURIComponent(data[key]).replace(/%20/g, '+')}`)
    .join('&')

  const config = getPayFastConfig()
  if (config.passphrase) {
    return `${paramString}&passphrase=${encodeURIComponent(config.passphrase)}`
  }
  return paramString
}

export function generatePayFastSignature(
  data: Record<string, string>
): string {
  const signatureString = buildPayFastSignatureString(data)
  return crypto.createHash('md5').update(signatureString).digest('hex')
}

// === Form Generation ===

export interface PayFastFormData {
  actionUrl: string
  fields: Record<string, string>
}

export function generatePayFastForm(
  plan: PlanTier,
  businessId: string,
  userId: string
): PayFastFormData {
  const config = getPayFastConfig()
  const amount = PLAN_PRICES[plan]
  const itemName = PLAN_NAMES[plan]
  const mPaymentId = `${userId.slice(0, 8)}_${businessId.slice(0, 8)}_${Date.now()}`

  const fields: Record<string, string> = {
    merchant_id: config.merchantId,
    merchant_key: config.merchantKey,
    return_url: config.returnUrl,
    cancel_url: config.cancelUrl,
    notify_url: config.notifyUrl,
    name_first: '',
    name_last: '',
    email_address: '',
    m_payment_id: mPaymentId,
    amount: amount.toFixed(2),
    item_name: itemName,
    item_description: `Monthly subscription for ${plan} plan`,
    subscription_type: '1',
    recurring_amount: amount.toFixed(2),
    frequency: '3', // Monthly
    cycles: '0', // Indefinite
    custom_str1: businessId,
    custom_str2: userId,
    custom_str3: plan,
  }

  fields['signature'] = generatePayFastSignature(fields)

  return {
    actionUrl: `${getBaseUrl()}/eng/process`,
    fields,
  }
}

// === IPN Verification ===

export function buildPayFastVerificationString(
  data: Record<string, string>
): string {
  const { signature: _, ...cleanData } = data
  return buildPayFastSignatureString(cleanData)
}

export async function verifyPayFastIPN(
  data: Record<string, string>
): Promise<boolean> {
  try {
    const verificationString = buildPayFastVerificationString(data)
    const baseUrl = getBaseUrl()

    const response = await fetch(`${baseUrl}/eng/query/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: verificationString + '&ssl=1',
    })

    const result = await response.text()
    return result.startsWith('VALID')
  } catch (error) {
    console.error('PayFast IPN verification error:', error)
    return false
  }
}

// === Data Extraction Helpers ===

export function extractPlanFromPayFastData(
  data: Record<string, string>
): PlanTier | null {
  const plan = data['custom_str3'] || ''
  if (plan === 'basic' || plan === 'pro' || plan === 'business') return plan
  return null
}

export function extractBusinessIdFromPayFastData(
  data: Record<string, string>
): string | null {
  return data['custom_str1'] || null
}

export function extractUserIdFromPayFastData(
  data: Record<string, string>
): string | null {
  return data['custom_str2'] || null
}