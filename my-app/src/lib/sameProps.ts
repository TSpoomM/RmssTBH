/*
 * Whether a chart's props are the same as before in value, not only in
 * identity. A chart redraws (and animates again) whenever it re-renders, so
 * a re-render with props that only look new - the same data sent again by
 * the server, an object rebuilt by a parent - should be skipped.
 */

const maxDepth = 24;

const isPlainObject = (value: object) => {
  const proto = Object.getPrototypeOf(value);

  return proto === Object.prototype || proto === null;
};

/**
 * Deep equality of data: arrays, plain objects, dates and primitives by
 * value. Functions, React elements and class instances count as equal only
 * when they are the same object, so a new callback still redraws.
 */
export const sameValue = (a: unknown, b: unknown, depth = 0): boolean => {
  if (Object.is(a, b)) return true;
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null ||
    depth > maxDepth
  ) {
    return false;
  }
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }

    return a.every((item, index) => sameValue(item, b[index], depth + 1));
  }
  // React elements, maps, class instances: only the same one is the same.
  if (!isPlainObject(a) || !isPlainObject(b) || "$$typeof" in a) {
    return false;
  }
  const aKeys = Object.keys(a);
  const bRecord = b as Record<string, unknown>;

  if (aKeys.length !== Object.keys(b).length) return false;

  return aKeys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(b, key) &&
      sameValue((a as Record<string, unknown>)[key], bRecord[key], depth + 1),
  );
};

/** Props compared key by key with `sameValue`. */
export const sameProps = (a: object, b: object) => sameValue(a, b);
