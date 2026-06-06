/**
 * POST /api/appointments/book
 *
 * Create an appointment from chatbot conversation data.
 * Validates the time slot is available before booking.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { business_id, customer_name, customer_phone, service, date, time_slot, notes } = body

    // Validate required fields
    if (!business_id || !customer_name || !service || !date || !time_slot) {
      return NextResponse.json(
        { error: 'Missing required fields: business_id, customer_name, service, date, time_slot' },
        { status: 400 }
      )
    }

    // Validate date format (YYYY-MM-DD)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: 'Invalid date format. Expected YYYY-MM-DD' },
        { status: 400 }
      )
    }

    // Validate time format (HH:MM)
    if (!/^\d{2}:\d{2}$/.test(time_slot)) {
      return NextResponse.json(
        { error: 'Invalid time format. Expected HH:MM' },
        { status: 400 }
      )
    }

    // Valid time range
    const [hours, minutes] = time_slot.split(':').map(Number)
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return NextResponse.json(
        { error: 'Invalid time value' },
        { status: 400 }
      )
    }

    // Check if business exists
    const supabase = await createClient()
    const { data: business } = await supabase
      .from('businesses')
      .select('id')
      .eq('id', business_id)
      .single()

    if (!business) {
      return NextResponse.json(
        { error: 'Business not found' },
        { status: 404 }
      )
    }

    // Optional: Check for time slot conflicts
    const { data: existing } = await supabase
      .from('appointments')
      .select('id')
      .eq('business_id', business_id)
      .eq('date', date)
      .eq('time_slot', time_slot)
      .in('status', ['pending', 'confirmed'])
      .limit(1)

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: 'This time slot is already booked. Please choose another time.' },
        { status: 409 }
      )
    }

    // Create the appointment
    const { data: appointment, error } = await supabase
      .from('appointments')
      .insert({
        business_id,
        customer_name,
        customer_phone: customer_phone || null,
        service,
        date,
        time_slot,
        status: 'confirmed',
        notes: notes || null,
      })
      .select()
      .single()

    if (error) {
      console.error('[Appointments/Book] Insert error:', error)
      return NextResponse.json(
        { error: 'Failed to create appointment' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        success: true,
        appointment: {
          id: appointment.id,
          business_id: appointment.business_id,
          customer_name: appointment.customer_name,
          customer_phone: appointment.customer_phone,
          service: appointment.service,
          date: appointment.date,
          time_slot: appointment.time_slot,
          status: appointment.status,
          created_at: appointment.created_at,
        },
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('[Appointments/Book] Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}