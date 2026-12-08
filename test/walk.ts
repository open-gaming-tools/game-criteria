// Every object inside a definition, at any depth: the conditions, choices, groups and values it
// is built from.

type Node = Readonly<Record<string, unknown>>;

const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null;

function children(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  return isNode(value) ? Object.values(value) : [];
}

export function nodes(value: unknown): Node[] {
  const own = isNode(value) && !Array.isArray(value) ? [value] : [];
  return [...own, ...children(value).flatMap(nodes)];
}
