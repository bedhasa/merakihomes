import type { Service } from './types';

export const MOBILE_CATEGORIES = [
  { id: 'cleaning', label: 'Cleaning', aliases: ['cleaning'] },
  { id: 'maid', label: 'Maid', aliases: ['maid'] },
  { id: 'care-taker', label: 'Care Taker', aliases: ['care-taker', 'caretaker', 'elderly-care'] },
  { id: 'security', label: 'Security', aliases: ['security'] },
] as const;

const normalize = (value: string) => value.toLowerCase().replace(/[_\s]+/g, '-');

export function mobileCategoryFor(service: Service) {
  const id = normalize(service.category?.id || '');
  const name = normalize(service.category?.name || '');
  return MOBILE_CATEGORIES.find((category) =>
    category.aliases.some((alias) => id === alias || name === alias || name.includes(alias)),
  );
}

export function mobileCategoryGroups(services: Service[]) {
  return MOBILE_CATEGORIES.map((category) => ({
    ...category,
    services: services.filter((service) => mobileCategoryFor(service)?.id === category.id),
    record: services.find((service) => mobileCategoryFor(service)?.id === category.id)?.category,
  }));
}
