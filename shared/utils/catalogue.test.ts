import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CatalogueCategory, CatalogueService } from '../types.ts';
import { groupByCategory, slugify } from './catalogue.ts';

const category = (id: string, name: string, displayOrder: number): CatalogueCategory => ({
  id,
  name,
  description: '',
  image: '',
  displayOrder,
});

const service = (id: string, name: string, displayOrder: number, cat: CatalogueCategory): CatalogueService => ({
  id,
  name,
  iconName: 'Sparkles',
  description: '',
  basePrice: 0,
  unit: 'visit',
  rating: 0,
  reviewsCount: 0,
  durationMinutes: 60,
  image: '',
  addons: [],
  category: cat,
  displayOrder,
});

describe('catalogue grouping', () => {
  it('groups and orders services by category then service order', () => {
    const home = category('home', 'Home', 1);
    const care = category('care', 'Care', 2);
    const grouped = groupByCategory([
      service('nanny', 'Nanny', 2, care),
      service('deep', 'Deep clean', 2, home),
      service('elder', 'Elder care', 1, care),
      service('basic', 'Basic clean', 1, home),
    ]);
    assert.deepEqual(
      grouped.map((g) => g.category.id),
      ['home', 'care'],
    );
    assert.deepEqual(
      grouped.map((g) => g.services.map((s) => s.id)),
      [
        ['basic', 'deep'],
        ['elder', 'nanny'],
      ],
    );
  });

  it('returns no groups for no services', () => {
    assert.deepEqual(groupByCategory([]), []);
  });
});

describe('slugify', () => {
  it('builds slugs and returns empty for non-Latin names', () => {
    assert.equal(slugify('Cleaning Service / Tsedat', '-'), 'cleaning-service-tsedat');
    assert.equal(slugify('Full-Time (Kuami)', '_'), 'full_time_kuami');
    assert.equal(slugify('ጽዳት', '-'), '');
    assert.equal(slugify('!!!', '_'), '');
    assert.equal(slugify('24h Guard', '-'), 'h-guard');
  });
});
