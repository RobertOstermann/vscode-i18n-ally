import { isNil } from "lodash";

export function cleanArray(array: any[]) {
  const cleaned = array.map((i) => cleanObject(i)).filter((i) => !isNil(i));
  return cleaned.length ? cleaned : undefined;
}

/** Remove undefined, empty objects, empty arrays from an object. */
export function cleanObject(obj: any): any {
  if (isNil(obj)) return undefined;
  if (Array.isArray(obj)) return cleanArray(obj);
  if (typeof obj !== "object") return obj;

  for (const key of Object.keys(obj)) {
    const value = cleanObject(obj[key]);
    if (isNil(value)) delete obj[key];
    else obj[key] = value;
  }

  return Object.keys(obj).length ? obj : undefined;
}
