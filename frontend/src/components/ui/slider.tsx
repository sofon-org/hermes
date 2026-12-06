import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import i18n from "@/lib/i18n"
import { cn } from "@/lib/utils"

// Slider do shadcn sobre o Base UI (um polegar): trilha fina, preenchimento até o valor e polegar com anel de foco.
function Slider<Value extends number>({
  className,
  thumbLabel,
  ...props
}: SliderPrimitive.Root.Props<Value> & { thumbLabel?: string }) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      thumbAlignment="edge"
      className={cn("data-horizontal:w-full", className)}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-5 w-full touch-none items-center select-none data-disabled:opacity-50">
        <SliderPrimitive.Track className="bg-foreground/15 relative h-1.5 w-full grow overflow-hidden rounded-full select-none">
          <SliderPrimitive.Indicator className="bg-foreground/80 rounded-full select-none" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          getAriaLabel={() => thumbLabel ?? i18n.t("value")}
          className="border-foreground/80 bg-background focus-visible:ring-ring/50 block size-3.5 shrink-0 rounded-full border-2 shadow-sm transition-[box-shadow,transform] outline-hidden select-none hover:ring-4 hover:ring-foreground/10 focus-visible:ring-4 active:scale-110"
        />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
