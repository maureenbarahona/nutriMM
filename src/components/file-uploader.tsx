'use client';

import { useState, useRef, type DragEvent } from 'react';
import { cn } from '@/lib/utils';
import { Camera, Image as ImageIcon } from 'lucide-react';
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

  const handleDragEnter = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };
  const handleDragLeave = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };
  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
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
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => void triggerFileSelect()}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={cn(
          'relative w-full aspect-video min-h-[210px] rounded-3xl border-2 border-dashed border-border bg-background/60 transition-colors flex flex-col justify-center items-center text-center p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          {
            'border-primary bg-primary-soft/25': isDragging,
            'cursor-pointer hover:border-primary/70': !disabled,
            'cursor-not-allowed opacity-60': disabled,
          }
        )}
      >
        {previewUrl ? (
          <Image
            src={previewUrl}
            alt={t('UnifiedScan.selectedFoodAlt')}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-contain rounded-3xl p-1"
          />
        ) : (
          <div className="flex flex-col items-center gap-2.5 text-muted-foreground">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft/50 text-primary">
              <Camera className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="font-headline text-base font-bold text-foreground">
              {t('ScanForm.uploaderHint')}
            </p>
            <p className="text-sm text-muted-foreground">{t('ScanForm.uploaderFormats')}</p>
          </div>
        )}
        {previewUrl && !disabled && (
          <span className="absolute bottom-3 right-3 bg-foreground/85 text-background text-xs font-bold px-3.5 py-2 rounded-full flex items-center gap-1.5 min-h-[44px]">
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            <span>{t('ScanForm.changeImage')}</span>
          </span>
        )}
      </button>
    </div>
  );
}
