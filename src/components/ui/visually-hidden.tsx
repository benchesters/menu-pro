
"use client"

import * as React from "react"
import * as VisuallyHiddenPrimitive from "@radix-ui/react-visually-hidden"

const VisuallyHidden = React.forwardRef<
  React.ElementRef<typeof VisuallyHiddenPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof VisuallyHiddenPrimitive.Root>
>(({ ...props }, ref) => {
  // @ts-expect-error - `ref` is not supported on this component.
  return <VisuallyHiddenPrimitive.Root {...props} ref={ref} />
})
VisuallyHidden.displayName = "VisuallyHidden"

export { VisuallyHidden }
