import { type ButtonHTMLAttributes, forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 font-medium rounded-[8px] transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none whitespace-nowrap',
  {
    variants: {
      variant: {
        primary: 'bg-[#102A5C] text-white hover:bg-[#0B1F44] border border-transparent',
        secondary:
          'bg-[#FFFFFF] text-[#0F172A] border border-[rgba(15,23,42,0.14)] hover:bg-[#ECEFF4]',
        subtle: 'bg-[#ECEFF4] text-[#0F172A] border border-transparent hover:bg-[#E2E8F0]',
        ghost: 'bg-transparent text-[#475569] hover:text-[#0F172A] hover:bg-[#ECEFF4]',
        danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B] border border-transparent',
        'danger-outline':
          'bg-[#FFFFFF] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEF2F2]',
      },
      size: {
        sm: 'h-8 px-3 text-[13px]',
        md: 'h-9 px-4 text-[14px]',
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
