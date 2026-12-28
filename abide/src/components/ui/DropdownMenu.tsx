import * as React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Check, ChevronRight } from "lucide-react";

export const Root = DropdownMenuPrimitive.Root;
export const Trigger = DropdownMenuPrimitive.Trigger;
export const Group = DropdownMenuPrimitive.Group;
export const Portal = DropdownMenuPrimitive.Portal;
export const Sub = DropdownMenuPrimitive.Sub;
export const RadioGroup = DropdownMenuPrimitive.RadioGroup;

export const Content = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>
>(
  (
    {
      className = "",
      sideOffset = 8,
      collisionPadding = 12,
      avoidCollisions = true,
      children,
      ...props
    },
    ref
  ) => (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        avoidCollisions={avoidCollisions}
        className={`z-50 min-w-[220px] overflow-hidden border-2 border-[#090B0E] bg-[#101217]/95 p-1.5 text-white shadow-[6px_6px_0_#090B0E] backdrop-blur-md ${className}`}
        style={{ outline: "1px solid rgba(0, 240, 255, 0.28)" }}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  )
);
Content.displayName = "DropdownMenuContent";

export const Arrow = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Arrow>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Arrow>
>(({ className = "", width = 10, height = 5, ...props }, ref) => (
  <DropdownMenuPrimitive.Arrow
    ref={ref}
    width={width}
    height={height}
    className={`fill-[#00D8F0] ${className}`}
    {...props}
  />
));
Arrow.displayName = "DropdownMenuArrow";

export const SubContent = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubContent>
>(({ className = "", collisionPadding = 12, sideOffset = 6, ...props }, ref) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.SubContent
      ref={ref}
      collisionPadding={collisionPadding}
      sideOffset={sideOffset}
      className={`z-50 min-w-[190px] overflow-hidden border-2 border-[#090B0E] bg-[#101217]/95 p-1.5 text-white shadow-[6px_6px_0_#090B0E] backdrop-blur-md ${className}`}
      style={{ outline: "1px solid rgba(0, 240, 255, 0.28)" }}
      {...props}
    />
  </DropdownMenuPrimitive.Portal>
));
SubContent.displayName = "DropdownMenuSubContent";

export const Label = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label>
>(({ className = "", ...props }, ref) => (
  <DropdownMenuPrimitive.Label
    ref={ref}
    className={`px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#E6D35C] select-none ${className}`}
    {...props}
  />
));
Label.displayName = "DropdownMenuLabel";

interface ItemProps
  extends React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> {
  destructive?: boolean;
}

export const Item = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Item>,
  ItemProps
>(({ className = "", destructive = false, ...props }, ref) => (
  <DropdownMenuPrimitive.Item
    ref={ref}
    className={`relative flex cursor-pointer select-none items-center justify-between gap-3 px-2.5 py-1.5 text-xs font-medium outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 ${
      destructive
        ? "text-red-300 data-[highlighted]:bg-red-500/20 data-[highlighted]:text-red-200"
        : "text-[#E5E7EB] data-[highlighted]:bg-[#00D8F0] data-[highlighted]:text-[#090B0E]"
    } ${className}`}
    {...props}
  />
));
Item.displayName = "DropdownMenuItem";

export const CheckboxItem = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>
>(({ className = "", children, ...props }, ref) => (
  <DropdownMenuPrimitive.CheckboxItem
    ref={ref}
    className={`relative flex cursor-pointer select-none items-center py-1.5 pl-7 pr-2.5 text-xs font-medium text-[#E5E7EB] outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-[#00D8F0] data-[highlighted]:text-[#090B0E] ${className}`}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <DropdownMenuPrimitive.ItemIndicator>
        <Check size={13} strokeWidth={2.75} />
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownMenuPrimitive.CheckboxItem>
));
CheckboxItem.displayName = "DropdownMenuCheckboxItem";

export const SubTrigger = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubTrigger>
>(({ className = "", children, ...props }, ref) => (
  <DropdownMenuPrimitive.SubTrigger
    ref={ref}
    className={`flex cursor-pointer select-none items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] outline-none transition-colors data-[state=open]:bg-[#1A2029] data-[highlighted]:bg-[#00D8F0] data-[highlighted]:text-[#090B0E] ${className}`}
    {...props}
  >
    <span className="flex items-center gap-2">{children}</span>
    <ChevronRight size={13} />
  </DropdownMenuPrimitive.SubTrigger>
));
SubTrigger.displayName = "DropdownMenuSubTrigger";

export const Separator = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>
>(({ className = "", ...props }, ref) => (
  <DropdownMenuPrimitive.Separator
    ref={ref}
    className={`my-1.5 h-px bg-white/15 ${className}`}
    {...props}
  />
));
Separator.displayName = "DropdownMenuSeparator";
