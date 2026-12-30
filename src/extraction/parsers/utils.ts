import type { DetectionResult } from "@/core/types";

const keys = ["start", "end", "fullStart", "fullEnd"] as const;

export function shiftDetectionPosition(
  result: DetectionResult[],
  offset: number,
) {
  return result.map((i) => {
    const data = { ...i };
    for (const key of keys) {
      const position = data[key];
      if (position !== undefined) data[key] = position + offset;
    }
    return data;
  });
}
