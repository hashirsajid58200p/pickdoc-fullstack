import { useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

interface FileDropzoneProps {
  onFileSelect: (file: File | null) => void;
  previewUrl?: string | null;
  label?: string;
  helperText?: string;
}

export function FileDropzone({
  onFileSelect,
  previewUrl,
  label = 'Upload portrait image',
  helperText = 'JPEG, PNG, or WebP up to 2 MB',
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  const handleFile = (file: File | null) => {
    setError(null);
    if (!file) {
      setLocalPreview(null);
      onFileSelect(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Only JPEG, PNG, or WebP files are accepted');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image must be 2 MB or smaller');
      return;
    }
    setLocalPreview(URL.createObjectURL(file));
    onFileSelect(file);
  };

  const shownPreview = localPreview || previewUrl;

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0] ?? null);
        }}
        className={cn(
          'flex items-center gap-4 p-4 rounded-[12px] border border-dashed transition-colors cursor-pointer bg-[#FFFFFF]',
          dragging
            ? 'border-[#102A5C] bg-[#EBF1FA]'
            : 'border-[rgba(15,23,42,0.2)] hover:border-[#102A5C]',
        )}
      >
        {shownPreview ? (
          <img
            src={shownPreview}
            alt="Selected preview"
            className="w-14 h-14 rounded-[8px] object-cover border border-[rgba(15,23,42,0.08)] shrink-0"
          />
        ) : (
          <div className="w-14 h-14 rounded-[8px] bg-[#ECEFF4] flex items-center justify-center text-[#102A5C] shrink-0">
            <Icon name="ph:upload-simple" size={20} />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-[#0F172A]">{label}</p>
          <p className="text-[12px] text-[#64748B] mt-0.5">{helperText}</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
      </div>
      {error && (
        <p role="alert" className="text-[12px] text-[#B91C1C] mt-1.5">
          {error}
        </p>
      )}
    </div>
  );
}
