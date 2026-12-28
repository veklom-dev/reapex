import * as React from "react";
import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";
import { Check, ChevronRight } from "lucide-react";

export const Root = ContextMenuPrimitive.Root;
export const Trigger = ContextMenuPrimitive.Trigger;
export const Group = ContextMenuPrimitive.Group;
export const Portal = ContextMenuPrimitive.Portal;
export const Sub = ContextMenuPrimitive.Sub;
export const RadioGroup = ContextMenuPrimitive.RadioGroup;

export const Content = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Content>
>(({ className = "", collisionPadding = 12, ...props }, ref) => (
  <ContextMenuPrimitive.Portal>
    <ContextMenuPrimitive.Content
      ref={ref}
      collisionPadding={collisionPadding}
      className={`z-50 min-w-[216px] overflow-hidden border-2 border-[#090B0E] bg-[#101217]/95 p-1.5 text-white shadow-[6px_6px_0_#090B0E] backdrop-blur-md ${className}`}
      style={{ outline: "1px solid rgba(0, 240, 255, 0.28)" }}
      {...props}
    />
  </ContextMenuPrimitive.Portal>
));
Content.displayName = "ContextMenuContent";

export const SubContent = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubContent>
>(({ className = "", collisionPadding = 12, sideOffset = 6, ...props }, ref) => (
  <ContextMenuPrimitive.Portal>
    <ContextMenuPrimitive.SubContent
      ref={ref}
      collisionPadding={collisionPadding}
      sideOffset={sideOffset}
      className={`z-50 min-w-[190px] overflow-hidden border-2 border-[#090B0E] bg-[#101217]/95 p-1.5 text-white shadow-[6px_6px_0_#090B0E] backdrop-blur-md ${className}`}
      style={{ outline: "1px solid rgba(0, 240, 255, 0.28)" }}
      {...props}
    />
  </ContextMenuPrimitive.Portal>
));
SubContent.displayName = "ContextMenuSubContent";

export const Label = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Label>
>(({ className = "", ...props }, ref) => (
  <ContextMenuPrimitive.Label
    ref={ref}
    className={`px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#E6D35C] select-none ${className}`}
    {...props}
  />
));
Label.displayName = "ContextMenuLabel";

interface ItemProps
  extends React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Item> {
  destructive?: boolean;
}

export const Item = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Item>,
  ItemProps
>(({ className = "", destructive = false, ...props }, ref) => (
  <ContextMenuPrimitive.Item
    ref={ref}
    className={`relative flex cursor-pointer select-none items-center justify-between gap-3 px-2.5 py-1.5 text-xs font-medium outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 ${
      destructive
        ? "text-red-300 data-[highlighted]:bg-red-500/20 data-[highlighted]:text-red-200"
        : "text-[#E5E7EB] data-[highlighted]:bg-[#00D8F0] data-[highlighted]:text-[#090B0E]"
    } ${className}`}
    {...props}
  />
));
Item.displayName = "ContextMenuItem";

export const CheckboxItem = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.CheckboxItem>
>(({ className = "", children, ...props }, ref) => (
  <ContextMenuPrimitive.CheckboxItem
    ref={ref}
    className={`relative flex cursor-pointer select-none items-center py-1.5 pl-7 pr-2.5 text-xs font-medium text-[#E5E7EB] outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-[#00D8F0] data-[highlighted]:text-[#090B0E] ${className}`}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <ContextMenuPrimitive.ItemIndicator>
        <Check size={13} strokeWidth={2.75} />
      </ContextMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </ContextMenuPrimitive.CheckboxItem>
));
CheckboxItem.displayName = "ContextMenuCheckboxItem";

export const SubTrigger = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubTrigger>
>(({ className = "", children, ...props }, ref) => (
  <ContextMenuPrimitive.SubTrigger
    ref={ref}
    className={`flex cursor-pointer select-none items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] outline-none transition-colors data-[state=open]:bg-[#1A2029] data-[highlighted]:bg-[#00D8F0] data-[highlighted]:text-[#090B0E] ${className}`}
    {...props}
  >
    <span className="flex items-center gap-2">{children}</span>
    <ChevronRight size={13} />
  </ContextMenuPrimitive.SubTrigger>
));
SubTrigger.displayName = "ContextMenuSubTrigger";

export const Separator = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Separator>
>(({ className = "", ...props }, ref) => (
  <ContextMenuPrimitive.Separator
    ref={ref}
    className={`my-1.5 h-px bg-white/15 ${className}`}
    {...props}
  />
));
Separator.displayName = "ContextMenuSeparator";
