import type { CatalogueService, CategoryGroup } from '../types';

/**
 * Groups services by their category. Categories sort by displayOrder then name,
 * services by displayOrder then name. Categories without services never appear.
 */
export function groupByCategory(services: CatalogueService[]): CategoryGroup[] {
  const groups = new Map<string, CategoryGroup>();
  for (const service of services) {
    const existing = groups.get(service.category.id);
    if (existing) existing.services.push(service);
    else groups.set(service.category.id, { category: service.category, services: [service] });
  }
  const byOrderThenName = (a: { order: number; name: string }, b: { order: number; name: string }) =>
    a.order - b.order || a.name.localeCompare(b.name);
  return [...groups.values()]
    .map((group) => ({
      category: group.category,
      services: [...group.services].sort((a, b) =>
        byOrderThenName(
          { order: a.displayOrder, name: a.name },
          { order: b.displayOrder, name: b.name },
        ),
      ),
    }))
    .sort((a, b) =>
      byOrderThenName(
        { order: a.category.displayOrder, name: a.category.name },
        { order: b.category.displayOrder, name: b.category.name },
      ),
    );
}

/**
 * Builds an id-safe slug from Latin text. Nothing is transliterated, so
 * non-Latin input yields ''. The result always starts with a letter.
 */
export function slugify(input: string, separator: '-' | '_'): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, separator)
    .replace(/^[^a-z]+/, '')
    .slice(0, 80)
    .replace(/[-_]+$/, '');
}
