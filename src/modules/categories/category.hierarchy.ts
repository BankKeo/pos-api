import { AppError } from '../../utils/app-error.js';

export type CategoryParentLookup = (id: string) => Promise<string | null | undefined>;

/**
 * Walks the parent chain and rejects self-parenting and circular hierarchies.
 * The lookup returns undefined when the category does not exist.
 */
export async function assertValidCategoryParent(
  categoryId: string | null,
  parentId: string | null,
  lookup: CategoryParentLookup,
): Promise<void> {
  if (!parentId) {
    return;
  }

  if (categoryId && parentId === categoryId) {
    throw new AppError(400, 'A category cannot be its own parent', 'CATEGORY_CYCLE');
  }

  const visited = new Set<string>();
  let current: string | null = parentId;

  while (current) {
    if (categoryId && current === categoryId) {
      throw new AppError(400, 'Category hierarchy would contain a cycle', 'CATEGORY_CYCLE');
    }

    if (visited.has(current)) {
      throw new AppError(400, 'Category hierarchy contains a cycle', 'CATEGORY_CYCLE');
    }

    visited.add(current);
    const next = await lookup(current);

    if (next === undefined) {
      throw new AppError(400, 'Parent category does not exist', 'INVALID_PARENT_CATEGORY');
    }

    current = next;
  }
}
