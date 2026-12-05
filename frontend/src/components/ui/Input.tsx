import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full h-10 px-3 rounded-[8px] bg-[#FFFFFF] text-[#0F172A] text-[14px] placeholder:text-[#64748B]',
        'border border-[rgba(15,23,42,0.16)] transition-[border-color,background-color] duration-150',
        'hover:border-[rgba(15,23,42,0.28)] focus:border-[#102A5C] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20',
        'disabled:bg-[#F5F7FA] disabled:text-[#64748B] disabled:cursor-not-allowed',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full min-h-[88px] px-3 py-2.5 rounded-[8px] bg-[#FFFFFF] text-[#0F172A] text-[14px] placeholder:text-[#64748B]',
      'border border-[rgba(15,23,42,0.16)] transition-[border-color] duration-150 resize-y',
      'hover:border-[rgba(15,23,42,0.28)] focus:border-[#102A5C] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-[13px] font-medium text-[#0F172A] mb-1.5"
    >
      {children}
      {required && (
        <span aria-hidden="true" className="text-[#B91C1C] ml-0.5">
          *
        </span>
      )}
    </label>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-[12px] text-[#B91C1C]">
      {message}
    </p>
  );
}
