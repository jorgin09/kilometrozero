export type RaceKind = 'single' | 'challenge'
export type RaceStatus = 'draft' | 'open' | 'closed'
export type Modality = 'digital' | 'kit'
export type Delivery = 'pickup' | 'shipping'
export type RegistrationStatus =
  | 'awaiting_payment'
  | 'in_review'
  | 'confirmed'
  | 'rejected'
  | 'cancelled'

export interface RaceEvent {
  id: string
  slug: string
  name: string
  description: string
  kind: RaceKind
  status: RaceStatus
  starts_on: string
  ends_on: string
  registration_ends_on: string
  distances_km: number[]
  goal_km: number | null
  goal_elevation_m: number | null
  digital_price: number | null
  kit_price: number | null
  kit_sizes: string[]
  shipping_price: number | null
}

export type RaceEventInput = Omit<RaceEvent, 'id'>

export interface Registration {
  id: string
  runner_name: string
  email: string
  phone: string
  distance_km: number | null
  modality: Modality
  kit_size: string | null
  delivery: Delivery | null
  address: string | null
  total: number
  status: RegistrationStatus
  bib: number | null
  receipt_path: string | null
  receipt_at: string | null
  review_note: string | null
  reviewed_by_name: string | null
  reviewed_at: string | null
  created_at: string
}

export type MyRegistration = Registration & {
  event: Pick<RaceEvent, 'slug' | 'name' | 'kind' | 'starts_on' | 'ends_on'>
}

// receipt_url es un enlace temporal
export type ReviewRegistration = Registration & { receipt_url: string | null }

export interface RegistrationInput {
  eventId: string
  runnerName: string
  phone: string
  distanceKm: number | null
  modality: Modality
  kitSize: string | null
  delivery: Delivery | null
  address: string
  expectedTotal: number
}

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string }
