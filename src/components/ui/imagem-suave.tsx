'use client';

import { type ImgHTMLAttributes, useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/classes';

export type ImagemSuaveProps = ImgHTMLAttributes<HTMLImageElement>;

export function ImagemSuave({
  className,
  loading = 'lazy',
  decoding = 'async',
  onLoad,
  onError,
  alt = '',
  src,
  ...props
}: ImagemSuaveProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [carregada, setCarregada] = useState(false);

  useEffect(() => {
    if (!imgRef.current?.complete) return;
    const id = window.requestAnimationFrame(() => setCarregada(true));
    return () => window.cancelAnimationFrame(id);
  }, [src]);

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onLoad={(event) => {
        setCarregada(true);
        onLoad?.(event);
      }}
      onError={(event) => {
        setCarregada(true);
        onError?.(event);
      }}
      className={cn(
        'transition-opacity duration-300',
        carregada ? 'opacity-100' : 'opacity-0',
        className,
      )}
      {...props}
    />
  );
}
