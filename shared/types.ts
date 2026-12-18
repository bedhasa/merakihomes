export type Currency = 'ETB' | 'USD';

export type PaymentMethodType = 'telebirr' | 'cbe_birr' | 'chapa' | 'card' | 'cash' | 'not_selected';

export interface ServiceAddon {
  id: string;
  name: string;
  price: number; // in USD base, dynamically converted to ETB
  icon: string;
}

export type PublicPrice = { amount: number; currency: Currency | string };

export interface CatalogueCategory {
  id: string;
  name: string;
  description: string;
  image: string;
  displayOrder: number;
  benefits?: string[];
}

export interface CatalogueService {
  id: string;
  name: string;
  iconName: string;
  description: string;
  detailDescription?: string;
  suitableFor?: string;
  requirements?: string;
  exclusions?: string;
  popularBadge?: string;
  /** Legacy service-level price in the service's own currency; not shown to customers. Use `fromPrice`. */
  basePrice: number;
  /** Cheapest bookable package price (from the API), or null when the price is set after review. */
  fromPrice?: PublicPrice | null;
  pricingType?: 'fixed' | 'quotation';
  unit: string;
  rating: number;
  reviewsCount: number;
  durationMinutes: number;
  image: string;
  addons: ServiceAddon[];
  category: CatalogueCategory;
  displayOrder: number;
}

export interface CategoryGroup {
  category: CatalogueCategory;
  services: CatalogueService[];
}

export interface ServicePackage {
  id: string;
  name: string;
  description: string;
  basePrice: number;
  currency: Currency;
  durationMinutes: number;
  image?: string;
  features?: string[];
  displayOrder?: number;
  suitableFor?: string;
  exclusions?: string;
  requirements?: string;
}

export interface ServiceQuestion {
  id: string;
  key: string;
  label: string;
  answerType: 'short_text' | 'number' | 'select' | 'yes_no' | 'photo';
  required: boolean;
  options: Array<{ value: string; label: string }>;
}

export interface Booking {
  id: string;
  serviceId: string;
  packageId?: string;
  packageName?: string;
  serviceName: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  address: string;
  neighborhood: string; // e.g., Bole, Kazanchis, Old Airport, Sarbet, CMC
  date: string;
  timeSlot: string;
  durationHours: number;
  cleanersCount: number;
  addonsSelected: string[];
  totalPrice: number; // starting estimate, in the booking currency (0 when priced after review)
  status:
    | 'draft'
    | 'requested'
    | 'awaiting_assignment'
    | 'assigned'
    | 'confirmed'
    | 'en_route'
    | 'arrived'
    | 'in_progress'
    | 'completed'
    | 'cancelled'
    | 'payment_pending'
    | 'payment_failed'
    | 'disputed';
  paymentMethod: PaymentMethodType;
  paymentStatus: 'pending' | 'processing' | 'paid' | 'failed' | 'refunded' | 'requires_verification';
  workerId?: string;
  workerPreference?: string;
  workerName?: string;
  workerAvatar?: string;
  workerRating?: number;
  etaMinutes?: number;
  proofPhoto?: string;
  notes?: string;
  createdAt: string;
}
