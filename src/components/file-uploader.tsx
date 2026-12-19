'use client';

import { useState, useRef, type DragEvent } from 'react';
import { cn } from '@/lib/utils';
import { UploadCloud, Image as ImageIcon } from 'lucide-react';
import Image from 'next/image';
import { useLanguage } from '@/context/language-context';
import { captureNativeFoodPhoto, isNativeMobile } from '@/lib/camera';

interface FileUploaderProps {
  onFileSelect: (file: File) => void;
  onDataUrlSelect?: (dataUrl: string) => void;
  previewUrl: string | null;
  disabled?: boolean;
}

export function FileUploader({
  onFileSelect,
  onDataUrlSelect,
  previewUrl,
  disabled,
}: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { t } = useLanguage();

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (disabled) return;
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      onFileSelect(files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onFileSelect(files[0]);
    }
  };

  const triggerFileSelect = async () => {
    if (disabled) return;
    if (isNativeMobile() && onDataUrlSelect) {
      try {
        const dataUrl = await captureNativeFoodPhoto();
        if (dataUrl) {
          onDataUrlSelect(dataUrl);
          return;
        }
      } catch (err) {
        console.error('Native camera failed, falling back to file input:', err);
      }
    }
    fileInputRef.current?.click();
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void triggerFileSelect();
        }
      }}
      className={cn(
        'relative group w-full aspect-video min-h-[180px] rounded-lg border-2 border-dashed border-border transition-all flex justify-center items-center text-center p-4',
        {
          'border-primary bg-secondary': isDragging,
          'cursor-pointer hover:border-primary/80': !disabled,
          'cursor-not-allowed bg-muted/50': disabled,
        }
      )}
      onClick={() => void triggerFileSelect()}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />
      {previewUrl ? (
        <Image
          src={previewUrl}
          alt="Selected food"
          fill
          unoptimized
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-contain rounded-md"
        />
      ) : (
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <UploadCloud className="h-10 w-10" />
          <p className="font-semibold">{t('ScanForm.uploaderHint')}</p>
          <p className="text-sm">{t('ScanForm.uploaderFormats')}</p>
        </div>
      )}
      {previewUrl && !disabled && (
        <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-3 py-2 rounded-full flex items-center gap-1.5 min-h-[44px]">
          <ImageIcon className="h-4 w-4" />
          <span>{t('ScanForm.changeImage')}</span>
        </div>
      )}
    </div>
  );
}
