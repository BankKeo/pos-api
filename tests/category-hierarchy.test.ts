import { describe, expect, it } from 'vitest';

import { assertValidCategoryParent } from '../src/modules/categories/category.hierarchy.js';

type Lookup = (id: string) => Promise<string | null | undefined>;

function lookupFrom(map: Record<string, string | null>): Lookup {
  return async (id) => (id in map ? map[id] : undefined);
}

describe('category hierarchy', () => {
  it('allows a valid parent chain', async () => {
    const lookup = lookupFrom({ b: 'c', c: null });

    await expect(assertValidCategoryParent('a', 'b', lookup)).resolves.toBeUndefined();
  });

  it('rejects a category being its own parent', async () => {
    const lookup = lookupFrom({});

    await expect(assertValidCategoryParent('a', 'a', lookup)).rejects.toThrow(
      'cannot be its own parent',
    );
  });

  it('rejects circular parent relationships', async () => {
    const lookup = lookupFrom({ b: 'c', c: 'a' });

    await expect(assertValidCategoryParent('a', 'b', lookup)).rejects.toThrow(
      'would contain a cycle',
    );
  });

  it('rejects a parent that does not exist', async () => {
    const lookup = lookupFrom({});

    await expect(assertValidCategoryParent('a', 'missing', lookup)).rejects.toThrow(
      'Parent category does not exist',
    );
  });

  it('allows a root category', async () => {
    const lookup = lookupFrom({});

    await expect(assertValidCategoryParent('a', null, lookup)).resolves.toBeUndefined();
  });
});
