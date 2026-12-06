import { type ButtonHTMLAttributes, forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 font-medium rounded-[10px] transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none whitespace-nowrap',
  {
    variants: {
      variant: {
        primary: 'bg-[#0B1F44] text-white hover:bg-[#132E5E] border border-[#0B1F44]',
        secondary:
          'bg-[#FFFFFF] text-[#0B1F44] border border-[rgba(11,31,68,0.16)] hover:bg-[#F6F8FB] hover:border-[rgba(11,31,68,0.28)]',
        subtle: 'bg-[#EEF3FA] text-[#0B1F44] border border-transparent hover:bg-[#E1EAF6]',
        ghost: 'bg-transparent text-[#526071] hover:text-[#0B1F44] hover:bg-[#EEF3FA]',
        danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B] border border-transparent',
        'danger-outline':
          'bg-[#FFFFFF] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEF2F2]',
      },
      size: {
        sm: 'h-9 px-3.5 text-[13px]',
        md: 'h-10 px-4 text-[14px]',
        lg: 'h-11 px-5 text-[14px]',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
