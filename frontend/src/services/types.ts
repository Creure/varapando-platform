import type { CreatorTheme } from '../theme/theme'

export interface Paginated<T> {
  results: T[]
}
export interface LoginHistoryEntry {
  id: number
  username: string
  email: string
  ip_address: string | null
  created_at: string
}
export interface User {
  id: number
  username: string
  email: string
  role: 'fan' | 'creator' | 'admin'
  handle: string | null
  profile_image?: string | null
  is_active?: boolean
  promotions_enabled?: boolean
  date_joined?: string
}
export interface Tier {
  id: number
  name: string
  description: string
  price_credits: number
  duration_days: number
  is_active?: boolean
  position?: number
}
export interface Creator {
  id: number
  handle: string
  display_name: string
  bio: string
  avatar: string | null
  banner: string | null
  banner_position_x: number
  banner_position_y: number
  theme: CreatorTheme
  default_video_visibility: 'public' | 'subscribers' | 'pay_per_view'
  default_video_price_credits: number
  is_verified: boolean
  promotions_enabled?: boolean
  view_count: number
  booking_enabled: boolean
  booking_whatsapp: string
  tiers: Tier[]
}
export interface CreatorAppointment {
  id: number
  creator: string
  creator_name: string
  creator_whatsapp: string
  fan_name: string
  starts_at: string
  note: string
  status: 'pending' | 'confirmed' | 'cancelled'
  created_at: string
}
export interface Video {
  id: number
  creator: string
  title: string
  description: string
  file: string | null
  thumbnail: string | null
  visibility: 'public' | 'subscribers' | 'pay_per_view'
  price_credits: number
  is_published: boolean
  album: number | null
  locked: boolean
  view_count: number
  created_at: string
  likes_count: number
  liked_by_me: boolean
  rating_average: number
  rating_count: number
  my_rating: number | null
}
export interface Photo {
  id: number
  creator: string
  title: string
  description: string
  image: string | null
  visibility: 'public' | 'subscribers' | 'pay_per_view'
  price_credits: number
  album: number | null
  locked: boolean
  view_count: number
  created_at: string
  likes_count: number
  liked_by_me: boolean
  rating_average: number
  rating_count: number
  my_rating: number | null
}
export interface Album {
  id: number
  creator: string
  title: string
  description: string
  visibility: 'public' | 'subscribers' | 'pay_per_view'
  price_credits: number
  is_published: boolean
  video_count: number
  photo_count: number
  locked: boolean
  created_at: string
}
export type ForYouEntry = ({ kind: 'photo'; item: Photo } | { kind: 'video'; item: Video }) & {
  album?: Pick<Album, 'id' | 'title' | 'visibility' | 'price_credits'> | null
  comments_count?: number
}
export interface ForYouFeedPage {
  count: number
  next: string | null
  previous: string | null
  results: ForYouEntry[]
}
export interface CreatorPromotion {
  id: number
  creator: string
  handle: string
  image: string | null
  video: number | null
  photo: number | null
  media_type: 'image' | 'video' | 'photo'
  media_url: string | null
  poster: string | null
  title: string
  caption: string
  position: number
  is_active: boolean
  theme: CreatorTheme
  created_at: string
}
export interface WalletEntry {
  id: number
  amount: number
  kind: string
  created_at: string
  metadata: { creator?: string; tier?: string; reason?: string; actor_username?: string; video_title?: string; photo_title?: string; album_title?: string; amount_minor?: number; currency?: string }
  source: string
  destination: string
}
export interface Wallet {
  balance: number
  entries: WalletEntry[]
  entries_page: number
  entries_page_size: number
  entries_count: number
  entries_total_pages: number
  payment_checkouts?: WalletPaymentCheckout[]
  card_payments_enabled: boolean
  credit_price_usd: string
  creator_earnings?: { total: number; by_kind: Record<string, number> }
}
export interface WalletPaymentCheckout {
  id: string
  status: 'pending' | 'paid' | 'failed'
  credits: number
  amount_minor: number
  currency: string
  coins_credited: boolean
  transaction_id: string | null
  created_at: string
  paid_at: string | null
}
export interface LustifyConfigurationStatus {
  enabled: boolean
  configured: boolean
  api_key_configured: boolean
  webhook_secret_configured: boolean
  mode: 'test' | 'live' | null
  source: 'admin' | 'environment'
  updated_at: string | null
  updated_by: string | null
}
export interface BalanceAuditEntry {
  username: string
  amount: number
  metadata: { actor_username: string; direction: 'add' | 'remove'; amount: number; reason: string }
  created_at: string
}
export interface AdminLedgerTransaction {
  id: string
  kind: string
  kind_label: string
  description: string
  amount: number
  payment_amount_minor: number | null
  payment_currency: string | null
  from: { label: string; amount: number }[]
  to: { label: string; amount: number }[]
  created_at: string
}
export interface AdminLedgerPage {
  count: number
  page: number
  page_size: number
  total_pages: number
  results: AdminLedgerTransaction[]
}
export interface AdminCardCheckout {
  id: string
  username: string
  provider_link_id: string | null
  status: 'pending' | 'paid' | 'failed'
  credits_expected: number
  coins_credited: number
  credit_matches_expected: boolean | null
  amount_minor: number
  currency: string
  transaction_id: string | null
  created_at: string
  paid_at: string | null
}
export interface AdminCardCheckoutPage {
  count: number
  page: number
  page_size: number
  total_pages: number
  results: AdminCardCheckout[]
}

export interface SubscriptionRecord {
  id: number
  tier: number
  tier_name: string
  creator: string
  status: 'active' | 'cancelled' | 'expired'
  started_at: string
  current_period_end: string
}
export interface Advertisement {
  id: number
  title: string
  target_url: string
  media_type: 'image' | 'video'
  media_url: string
}
