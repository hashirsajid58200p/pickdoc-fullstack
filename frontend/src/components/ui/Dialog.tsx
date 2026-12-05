import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Icon } from './Icon';
import { cn } from '@/lib/utils';

interface ModalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function ModalDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: ModalDialogProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-[#0F172A]/40 transition-opacity duration-150" />
        <BaseDialog.Popup
          className={cn(
            'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-32px)] max-w-[520px] max-h-[85vh] overflow-y-auto',
            'bg-[#FFFFFF] border border-[rgba(15,23,42,0.1)] rounded-[16px] shadow-float p-6',
            className,
          )}
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <BaseDialog.Title className="text-[18px] font-medium text-[#0F172A] leading-6">
                {title}
              </BaseDialog.Title>
              {description && (
                <BaseDialog.Description className="text-[13px] text-[#475569] mt-1">
                  {description}
                </BaseDialog.Description>
              )}
            </div>
            <BaseDialog.Close
              aria-label="Close dialog"
              className="h-8 w-8 rounded-[8px] inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#ECEFF4] transition-colors cursor-pointer"
            >
              <Icon name="ph:x" size={16} />
            </BaseDialog.Close>
          </div>
          {children}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
