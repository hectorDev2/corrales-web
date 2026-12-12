import { getImageProps } from "next/image";

// Debe coincidir con images.remotePatterns de next.config.ts. Una URL fuera de
// esta lista haría que next/image lance error, así que cae a un <img> normal.
function canOptimize(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const host = new URL(src).hostname;
    return (
      host.endsWith(".supabase.co") ||
      host === "images.unsplash.com" ||
      host === "delosi-pidelo.s3.amazonaws.com" ||
      host === "lh3.googleusercontent.com"
    );
  } catch {
    return false;
  }
}

interface OptimizedPictureProps {
  src: string;
  mobileSrc?: string | null;
  alt: string;
  className?: string;
  pictureClassName?: string;
  /** Imagen principal visible al cargar (LCP): carga eager y con prioridad alta. */
  priority?: boolean;
  /** Tamaño intrínseco de la versión de escritorio (solo define la proporción). */
  width?: number;
  height?: number;
  mobileWidth?: number;
  mobileHeight?: number;
  sizes?: string;
}

/**
 * <picture> con dirección de arte (móvil/escritorio) servida por el optimizador
 * de Next: WebP/AVIF y anchos adaptados al dispositivo.
 */
export function OptimizedPicture({
  src,
  mobileSrc,
  alt,
  className,
  pictureClassName,
  priority = false,
  width = 1600,
  height = 351,
  mobileWidth = 800,
  mobileHeight = 615,
  sizes = "100vw",
}: OptimizedPictureProps) {
  const useMobile = Boolean(mobileSrc);
  if (!canOptimize(src) || (useMobile && !canOptimize(mobileSrc as string))) {
    return (
      <picture className={pictureClassName}>
        {mobileSrc && <source media="(max-width: 767px)" srcSet={mobileSrc} />}
        { }
        <img
          src={src}
          alt={alt}
          className={className}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
        />
      </picture>
    );
  }

  const common = { alt, sizes, priority };
  const { props: desktop } = getImageProps({ ...common, src, width, height, quality: 75 });
  const mobile = mobileSrc
    ? getImageProps({ ...common, src: mobileSrc, width: mobileWidth, height: mobileHeight, quality: 75 }).props
    : null;

  const { srcSet: desktopSrcSet, ...img } = desktop;
  return (
    <picture className={pictureClassName}>
      {mobile && <source media="(max-width: 767px)" srcSet={mobile.srcSet} />}
      {mobile && <source media="(min-width: 768px)" srcSet={desktopSrcSet} />}
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <img {...img} srcSet={desktopSrcSet} className={className} />
    </picture>
  );
}
