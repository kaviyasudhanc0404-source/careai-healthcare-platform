import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-medical focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-medical-soft hover:bg-primary-hover hover:shadow-medical-medium",
        destructive: "bg-destructive text-destructive-foreground shadow-medical-soft hover:opacity-90 hover:shadow-medical-medium",
        outline: "border-2 border-primary text-primary shadow-medical-soft hover:bg-primary hover:text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-medical-soft hover:bg-secondary-hover hover:shadow-medical-medium",
        ghost: "hover:bg-muted hover:text-muted-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        
        // Medical-specific variants
        medical: "bg-gradient-primary text-primary-foreground shadow-medical-medium hover:opacity-90 hover:shadow-medical-strong transition-bounce",
        "medical-secondary": "bg-gradient-secondary text-secondary-foreground shadow-medical-medium hover:opacity-90 hover:shadow-medical-strong transition-bounce",
        "medical-outline": "border-2 border-primary text-primary bg-background hover:bg-primary hover:text-primary-foreground shadow-medical-soft hover:shadow-medical-medium",
        "medical-success": "bg-success text-success-foreground shadow-medical-soft hover:bg-accent-hover hover:shadow-medical-medium",
        "medical-ghost": "text-primary hover:bg-primary/10 hover:text-primary transition-medical",
      },
      size: {
        default: "h-11 px-6 py-3",
        sm: "h-9 px-4 py-2 text-xs",
        lg: "h-12 px-8 py-4 text-base",
        xl: "h-14 px-10 py-5 text-lg",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
