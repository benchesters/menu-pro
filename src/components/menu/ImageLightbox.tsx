
'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { UploadCloud, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface ImageLightboxProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string | null | undefined;
  imageAlt: string;
  onReplace: (file: File) => void;
  onDelete: () => void;
}

interface ImageMetadata {
  dimensions: string;
  size: string;
  name: string;
}

function getDisplayUrl(url: string | null | undefined, width: number = 1200): string {
    const height = Math.round(width * (2/3));
    if (!url || url === 'https://placehold.co/100x100.png') return `https://placehold.co/${width}x${height}.png`;
    if (url.startsWith('data:')) return url;
    return url.replace(/width=[0-9]+|width=%s/, `width=${width}`);
};

function formatBytes(bytes: number, decimals = 2): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}


export function ImageLightbox({
  isOpen,
  onOpenChange,
  imageUrl,
  imageAlt,
  onReplace,
  onDelete,
}: ImageLightboxProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [metadata, setMetadata] = useState<ImageMetadata | null>(null);

  useEffect(() => {
    if (isOpen && imageUrl) {
      const img = new window.Image();

      img.onload = () => {
        let size = '';
        if (imageUrl.startsWith('data:')) {
          const base64 = imageUrl.split(',')[1];
          const bytes = window.atob(base64).length;
          size = formatBytes(bytes);
        }
        
        setMetadata({
          dimensions: `${img.naturalWidth} x ${img.naturalHeight}`,
          size: size,
          name: imageUrl.startsWith('data:') ? 'Uploaded file' : imageUrl.split('/').pop()?.split('?')[0] || 'Image',
        });
      };
      
      img.onerror = () => {
        setMetadata({ dimensions: 'Unknown', size: 'Unknown', name: 'Invalid Image' });
      };

      img.src = getDisplayUrl(imageUrl, 50); // Use small version for metadata check to save bandwidth
    } else {
        setMetadata(null);
    }
  }, [isOpen, imageUrl]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onReplace(file);
    }
    // Close the lightbox after a new file is chosen
    onOpenChange(false);
  };
  
  const handleDelete = () => {
    onDelete();
    onOpenChange(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0">
        <DialogHeader className="p-4 border-b">
            <DialogTitle>Image Preview</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Image
            src={getDisplayUrl(imageUrl, 1200)}
            alt={`${imageAlt} - lightbox`}
            width={1200}
            height={800}
            className="object-contain w-full h-auto max-h-[70vh]"
            onError={(e) => { e.currentTarget.src = 'https://placehold.co/1200x800.png'; }}
          />
        </div>
        <DialogFooter className="p-4 border-t bg-background rounded-b-lg flex-col sm:flex-row sm:justify-between items-start sm:items-center gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {metadata && (
                    <>
                        <Badge variant="outline" className="truncate max-w-[200px]">{metadata.name}</Badge>
                        <Badge variant="outline">{metadata.dimensions}</Badge>
                        {metadata.size && <Badge variant="outline">{metadata.size}</Badge>}
                    </>
                )}
            </div>
            <div className="flex gap-2 self-end sm:self-center">
                <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                >
                    <UploadCloud className="mr-2 h-4 w-4" />
                    Replace
                </Button>
                <Button
                    variant="destructive"
                    onClick={handleDelete}
                >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                </Button>
            </div>
        </DialogFooter>
        <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/gif"
            className="sr-only"
            onChange={handleFileSelect}
        />
      </DialogContent>
    </Dialog>
  );
}
