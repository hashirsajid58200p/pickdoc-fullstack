import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full h-11 px-3.5 rounded-[10px] bg-[#FFFFFF] text-[#0B1F44] text-[14px] placeholder:text-[#64748B]',
        'border border-[rgba(11,31,68,0.16)] transition-[border-color,background-color,box-shadow] duration-150',
        'hover:border-[rgba(11,31,68,0.28)] focus:border-[#0B1F44] focus:outline-none focus:ring-2 focus:ring-[#0B1F44]/15',
        'disabled:bg-[#F6F8FB] disabled:text-[#64748B] disabled:cursor-not-allowed',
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
      'w-full min-h-[96px] px-3.5 py-2.5 rounded-[10px] bg-[#FFFFFF] text-[#0B1F44] text-[14px] placeholder:text-[#64748B]',
      'border border-[rgba(11,31,68,0.16)] transition-[border-color,box-shadow] duration-150 resize-y',
      'hover:border-[rgba(11,31,68,0.28)] focus:border-[#0B1F44] focus:outline-none focus:ring-2 focus:ring-[#0B1F44]/15',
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
      className="block text-[13px] font-medium text-[#0B1F44] mb-1.5"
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
    <p role="alert" className="mt-1.5 text-[12px] text-[#B91C1C]">
      {message}
    </p>
  );
}
