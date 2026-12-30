import type { ComponentProps } from "react";

import { Button } from "./Button";

/** A button without a text. The label is its tooltip, also when it is disabled. */
export const IconButton = ({
  label,
  tooltip = label,
  ...props
}: ComponentProps<typeof Button> & { label: string; tooltip?: string }) => (
  <span className="inline-flex shrink-0" title={tooltip}>
    <Button variant="ghost" size="icon" aria-label={label} {...props} />
  </span>
);
