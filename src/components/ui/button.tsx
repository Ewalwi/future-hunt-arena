import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium font-display uppercase tracking-wider ring-offset-background transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_20px_hsl(180_100%_50%_/_0.3)]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border-2 border-primary bg-transparent text-primary hover:bg-primary/10 shadow-[0_0_20px_hsl(180_100%_50%_/_0.3)]",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-[0_0_20px_hsl(300_100%_60%_/_0.3)]",
        ghost: "text-foreground hover:bg-primary/10 hover:text-primary",
        link: "text-primary underline-offset-4 hover:underline",
        cyber:
          "bg-gradient-to-r from-primary/20 to-secondary/20 border border-primary/50 text-foreground hover:from-primary/30 hover:to-secondary/30 hover:border-primary backdrop-blur-sm",
        neon: "bg-transparent border-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground shadow-[0_0_20px_hsl(180_100%_50%_/_0.5)] hover:shadow-[0_0_30px_hsl(180_100%_50%_/_0.8)]",
        hunter:
          "bg-[hsl(0_100%_55%_/_0.2)] border-2 border-[hsl(0_100%_55%)] text-[hsl(0_100%_55%)] hover:bg-[hsl(0_100%_55%)] hover:text-background",
        prey: "bg-[hsl(150_100%_45%_/_0.2)] border-2 border-[hsl(150_100%_45%)] text-[hsl(150_100%_45%)] hover:bg-[hsl(150_100%_45%)] hover:text-background",
      },
      size: {
        default: "h-10 px-6 py-2",
        sm: "h-9 rounded-md px-4",
        lg: "h-12 rounded-md px-8 text-base",
        xl: "h-14 rounded-lg px-10 text-lg",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

import { useClickSound } from "@/hooks/useClickSound";

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    // Play a short futuristic click sound on each button press
    const { playType } = useClickSound();

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      try {
        // fire-and-forget
        playType("click");
      } catch (e) {
        /* ignore */
      }
      // forward original onClick
      if (typeof props.onClick === "function") props.onClick(e);
    };

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
        onClick={handleClick}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
