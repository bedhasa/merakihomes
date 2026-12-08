// Curated from migrations 005, 011, 026, and 017. Conflicts are skipped by the initializer.
// Do not source this file from demo-catalogue.json or demo seed scripts.
export const categories = [
  { id: 'cleaning', name: 'Cleaning', description: 'Home and commercial cleaning services.', image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80', displayOrder: 1 },
  { id: 'home_maintenance', name: 'Home & Garden', description: 'Repairs, maintenance, and outdoor care.', image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80', displayOrder: 2 },
  { id: 'family_care', name: 'Family Care', description: 'Childcare and companion support at home.', image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80', displayOrder: 3 },
  { id: 'cooking', name: 'Cooking', description: 'In-home meal preparation.', image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80', displayOrder: 4 },
];
export const services = [
  // Migration 005 does not assign service display_order; use its default (0).
  { id: 'handyman_plumbing', name: 'Minor Home Repairs', description: 'Small household repairs, fittings, and maintenance. Share the issue and our team will review the work and price with you.', price: 150, currency: 'USD', duration: 60, image: 'https://images.unsplash.com/photo-1505798577917-a65157d3320a?auto=format&fit=crop&w=800&q=80', category: 'home_maintenance', order: 0 },
  { id: 'gardening_outdoor', name: 'Gardening & Outdoor', description: 'Garden care and outdoor upkeep for homes. Tell us about the space and the work you have in mind.', price: 0, currency: 'ETB', duration: 60, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80', category: 'home_maintenance', order: 0 },
  { id: 'office_cleaning', name: 'Office & Commercial Cleaning', description: 'Cleaning requests for offices and commercial spaces. Scope and schedule are reviewed before confirmation.', price: 0, currency: 'ETB', duration: 60, image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=800&q=80', category: 'cleaning', order: 0 },
  { id: 'elder_companion', name: 'Elder Companion Care', description: 'Companion support requests for older adults. Share the kind of support and preferred schedule for a careful review.', price: 0, currency: 'ETB', duration: 60, image: 'https://images.unsplash.com/photo-1576765608866-5b51046452b6?auto=format&fit=crop&w=800&q=80', category: 'family_care', order: 0 },
  { id: 'childcare_nanny', name: 'Childcare & Babysitting', description: 'Childcare support requests for your family. Share ages, schedule, and care needs so we can review the right arrangement.', price: 150, currency: 'USD', duration: 60, image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=800&q=80', category: 'family_care', order: 0 },
  { id: 'cooking_service', name: 'Personal Cooking', description: 'In-home meal preparation requests. Tell us about servings, dietary needs, and ingredient arrangements.', price: 250, currency: 'USD', duration: 90, image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=800&q=80', category: 'cooking', order: 0 },
  { id: 'maid_laundry', name: 'Laundry & Ironing', description: 'Laundry, ironing, and garment care requests for your household. Final scope is reviewed with you.', price: 35, currency: 'USD', duration: 180, image: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?auto=format&fit=crop&w=800&q=80', category: 'cleaning', order: 0 },
  { id: 'premium_home_cleaning', name: 'Premium Home Cleaning', description: 'Thoughtful home cleaning for apartments and villas, with the requested rooms and priorities agreed before a visit.', price: 25, currency: 'USD', duration: 120, image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80', category: 'cleaning', order: 0 },
];
export const skills = [
  ['minor_home_repairs','Minor home repairs','General minor household repair and maintenance skill.','handyman_plumbing'],
  ['gardening_outdoor','Gardening and outdoor care','Garden care and outdoor upkeep skill.','gardening_outdoor'],
  ['commercial_cleaning','Commercial cleaning','Office and commercial cleaning skill.','office_cleaning'],
  ['elder_companionship','Elder companionship','Non-medical companionship and household support skill.','elder_companion'],
  ['childcare','Childcare','Childcare and babysitting skill; qualification checks remain operational requirements.','childcare_nanny'],
  ['personal_cooking','Personal cooking','In-home meal preparation skill.','cooking_service'],
  ['laundry_ironing','Laundry and ironing','Laundry, ironing, and garment care skill.','maid_laundry'],
  ['home_cleaning','Home cleaning','Residential home cleaning skill.','premium_home_cleaning'],
];
