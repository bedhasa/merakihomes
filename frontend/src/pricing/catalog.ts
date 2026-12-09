export const homeSizes = [
  { id: 'one-bedroom', label: '1 bedroom' },
  { id: 'two-bedroom', label: '2 bedroom' },
  { id: 'three-bedroom', label: '3 bedroom' },
  { id: 'villa', label: 'Villa' },
] as const;

export type HomeSize = (typeof homeSizes)[number]['id'];

export const subscriptionPlans = [
  {
    id: 'essential-clean',
    name: 'Essential Clean',
    frequency: '1 visit per week',
    visits: '4 visits per month',
    discount: '10% recurring discount',
    minimum: '1-month minimum',
    popular: false,
    prices: { 'one-bedroom': 1800, 'two-bedroom': 2160, 'three-bedroom': 3240, villa: 4680 },
    benefits: ['Cleaning supplies included', 'Before-and-after photo documentation', 'Flexible one-month starter plan'],
  },
  {
    id: 'weekly-care',
    name: 'Weekly Care',
    frequency: '2 visits per week',
    visits: '8 visits per month',
    discount: '15% recurring discount',
    minimum: '1-month minimum',
    popular: true,
    prices: { 'one-bedroom': 5440, 'two-bedroom': 6120, 'three-bedroom': 8840, villa: 12920 },
    benefits: ['Same assigned vetted worker', 'Priority scheduling', 'Free replacement worker if your worker is absent'],
  },
  {
    id: 'full-care',
    name: 'Full Care',
    frequency: '3 visits per week',
    visits: '12 visits per month',
    discount: '20% recurring discount',
    minimum: '3-month minimum',
    popular: false,
    prices: { 'one-bedroom': 7680, 'two-bedroom': 8640, 'three-bedroom': 12480, villa: 18240 },
    benefits: ['Dedicated service coordinator', 'Monthly quality check-in', 'Maximum recurring savings'],
  },
] as const;

export const premiumPlans = [
  {
    id: 'family-full-service',
    name: 'Family Full Service',
    minimum: '3-month minimum',
    prices: { 'one-bedroom': 11040, 'two-bedroom': 11720, 'three-bedroom': 14440, villa: null },
    villaStartingAt: 18520,
    benefits: ['2 cleaning visits per week', '2 cooking sessions per week', 'Weekly laundry and wash-and-fold', 'Dedicated household specialist'],
  },
  {
    id: 'premium-hotel-level',
    name: 'Premium Hotel-Level',
    minimum: '3-month minimum',
    prices: {
      'one-bedroom': [13600, 16320],
      'two-bedroom': [15300, 18360],
      'three-bedroom': [22100, 26520],
      villa: [32300, 38760],
    },
    benefits: ['Hotel-standard housekeeping', 'Premium linen and wardrobe care', 'L4 hotel-level specialist', 'Private chef option', 'Dedicated household coordinator', 'Premium backup and quality oversight'],
  },
] as const;

export const elderCareAddon = {
  name: 'Elder Care Subscription Add-on',
  visitLength: '4 hours per visit',
  benefits: ['Companionship and mobility assistance', 'Personal hygiene and meal assistance', 'Medication reminders and family reports'],
  frequencies: [
    { visits: '2 visits per week', monthlyPrice: 5440 },
    { visits: '3 visits per week', monthlyPrice: 7680 },
  ],
} as const;

export type PriceValue = number | readonly [number, number] | null;
export type OnDemandGroup =
  | {
      title: string;
      type: 'table';
      headers: string[];
      rows: Array<{ service: string; serviceId: string; prices: number[] }>;
    }
  | {
      title: string;
      type: 'list';
      note?: string;
      rows: Array<{ service: string; serviceId: string; price: PriceValue; unit: string }>;
    };

export const onDemandGroups: OnDemandGroup[] = [
  {
    title: 'Home cleaning',
    type: 'table',
    headers: ['Service', '1 bedroom', '2 bedroom', '3 bedroom', 'Villa'],
    rows: [
      { service: 'Basic Cleaning', serviceId: 'premium_home_cleaning', prices: [500, 600, 900, 1300] },
      { service: 'Standard Cleaning', serviceId: 'premium_home_cleaning', prices: [800, 900, 1300, 1900] },
      { service: 'Deep Cleaning', serviceId: 'premium_home_cleaning', prices: [1500, 1800, 2800, 4200] },
    ],
  },
  {
    title: 'Home cooking',
    type: 'list',
    rows: [
      { service: 'Standard household cooking', price: 500, unit: 'per session', serviceId: 'cooking_service' },
      { service: 'Hotel-level chef', price: [1200, 1800], unit: 'per session', serviceId: 'cooking_service' },
    ],
  },
  {
    title: 'Laundry and additional services',
    type: 'list',
    rows: [
      { service: 'Laundry and ironing', price: [300, 500], unit: 'per load', serviceId: 'maid_laundry' },
      { service: 'Steam ironing', price: [200, 400], unit: 'per hour', serviceId: 'maid_laundry' },
      { service: 'Balcony or terrace cleaning', price: [200, 400], unit: 'per service', serviceId: 'premium_home_cleaning' },
      { service: 'Fridge or oven interior cleaning', price: [200, 400], unit: 'per appliance', serviceId: 'premium_home_cleaning' },
      { service: 'Window and glass polishing', price: [300, 500], unit: 'per service', serviceId: 'premium_home_cleaning' },
    ],
  },
  {
    title: 'Handyman services',
    note: 'Parts and materials are charged separately where applicable.',
    type: 'list',
    rows: [
      { service: 'Electrical and lighting', price: [600, 1200], unit: 'per service', serviceId: 'handyman_plumbing' },
      { service: 'Plumbing and sanitary', price: [600, 1300], unit: 'per service', serviceId: 'handyman_plumbing' },
      { service: 'Carpentry and mounting', price: [500, 1100], unit: 'per service', serviceId: 'handyman_plumbing' },
      { service: 'Painting and appliance care', price: [800, 1800], unit: 'per service', serviceId: 'handyman_plumbing' },
    ],
  },
] as const;

export const subscriptionRules = [
  'Essential Clean and Weekly Care have a 1-month minimum commitment.',
  'Full Care, Family Full Service, and Premium Hotel-Level have a 3-month minimum commitment.',
  'Prices stay locked during an active commitment. One free reschedule is available each month.',
  'Customers may pause up to 2 weeks per quarter with 7 days’ notice. Cancellation requires 14 days’ notice.',
  'Unused visits do not roll over. A replacement worker is provided if the assigned worker is absent.',
  'Upgrades apply from the next visit and are prorated. Downgrades apply at renewal.',
] as const;

export function formatEtb(value: PriceValue): string {
  if (value === null) return 'Custom quote';
  const format = (amount: number) => new Intl.NumberFormat('en-US').format(amount);
  if (typeof value === 'number') return `${format(value)} ETB`;
  return `${format(value[0])}–${format(value[1])} ETB`;
}
