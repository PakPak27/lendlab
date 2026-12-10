// TD-3 (#87): compare the shape of a real API response with a contract sample.
// Shape = the object keys and the JSON type of every value, checked all the way down.
// Arrays are compared by their first element. null matches any type, because nullable
// fields (for example description) may be null in one and set in the other.

function kind(v: unknown): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

export function shapeDiff(actual: unknown, sample: unknown, path = '$'): string[] {
  const a = kind(actual);
  const s = kind(sample);
  if (a === 'null' || s === 'null') return [];
  if (a !== s) return [`${path}: expected ${s}, got ${a}`];

  if (a === 'array') {
    const [first] = actual as unknown[];
    const [sampleFirst] = sample as unknown[];
    if (first === undefined || sampleFirst === undefined) return [];
    return shapeDiff(first, sampleFirst, `${path}[0]`);
  }

  if (a === 'object') {
    const ao = actual as Record<string, unknown>;
    const so = sample as Record<string, unknown>;
    const diffs: string[] = [];
    for (const key of Object.keys(so)) {
      if (!(key in ao)) diffs.push(`${path}.${key}: missing in the response`);
      else diffs.push(...shapeDiff(ao[key], so[key], `${path}.${key}`));
    }
    for (const key of Object.keys(ao)) {
      if (!(key in so)) diffs.push(`${path}.${key}: not in the contract sample`);
    }
    return diffs;
  }
  return [];
}
