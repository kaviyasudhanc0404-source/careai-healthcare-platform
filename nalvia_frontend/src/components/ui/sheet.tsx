import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "@/components/icons";
import Scroller from "@/components/kit/Scroller";
import { cn } from "@/lib/utils";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Buttons shown next to the title */
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Panel that slides in from the right edge */
export const Sheet: React.FC<SheetProps> = ({ open, onOpenChange, title, actions, className, children }) => (
  <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className={cn(
          "fixed inset-y-2 right-2 z-50 flex w-[calc(100%-1rem)] max-w-sm flex-col rounded-3xl border bg-popover shadow-2xl duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right",
          className,
        )}
      >
        <div className="flex items-center gap-2 border-b p-4 pl-5">
          <DialogPrimitive.Title className="flex-1 text-lg font-semibold">{title}</DialogPrimitive.Title>
          {actions}
          <DialogPrimitive.Close aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>
        </div>
        <Scroller down wrapClassName="flex-1">{children}</Scroller>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);
