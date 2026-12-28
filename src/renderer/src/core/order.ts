/** Leva o item `id` para antes de `before` (null = fim). Sem item, ou antes dele mesmo, nada muda. */
export function insertBefore<T>(items: T[], id: string, before: string | null, idOf: (item: T) => string): T[] {
  const moved = items.find((item) => idOf(item) === id);
  if (!moved || id === before) return items;
  const rest = items.filter((item) => item !== moved);
  const index = rest.findIndex((item) => idOf(item) === before);
  return rest.toSpliced(index < 0 ? rest.length : index, 0, moved);
}
