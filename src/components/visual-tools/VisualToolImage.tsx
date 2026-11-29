import { useState } from "react";
import {
  getEffectivePrintDpi,
  isLowResolutionForPrint,
} from "@/lib/visual-tools/output";
import type { VisualToolOutputSettings } from "@/lib/visual-tools/types";

interface VisualToolImageProps {
  src: string;
  alt: string;
  settings: VisualToolOutputSettings;
  frameClassName?: string;
  showResolutionWarning?: boolean;
  eager?: boolean;
}

/** صورة أصلية بلا قص أو تكبير اصطناعي، مع فحص أبعادها عند اكتمال العرض. */
export function VisualToolImage({
  src,
  alt,
  settings,
  frameClassName = "",
  showResolutionWarning = false,
  eager = true,
}: VisualToolImageProps) {
  const [dimensions, setDimensions] = useState<{
    src: string;
    width: number;
    height: number;
  } | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const currentDimensions = dimensions?.src === src ? dimensions : null;
  const failed = failedSrc === src;
  const lowResolution =
    currentDimensions !== null &&
    isLowResolutionForPrint(currentDimensions.width, currentDimensions.height, settings);

  return (
    <div className="min-w-0 space-y-1">
      <div
        className={`visual-tool-image-frame flex items-center justify-center overflow-hidden rounded-lg bg-muted ${frameClassName}`}
      >
        {failed && (
          <p role="alert" className="p-2 text-center text-xs text-muted-foreground">
            تعذّر تحميل الصورة
          </p>
        )}
        <img
          key={src}
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          onLoad={(event) => {
            const image = event.currentTarget;
            setDimensions({
              src,
              width: image.naturalWidth,
              height: image.naturalHeight,
            });
            setFailedSrc(null);
          }}
          onError={() => setFailedSrc(src)}
          className={failed ? "hidden" : "h-full w-full object-contain"}
        />
      </div>
      {showResolutionWarning && currentDimensions && lowResolution && (
        <p role="status" className="text-[11px] leading-relaxed text-muted-foreground print:hidden">
          قد تبدو هذه الصورة غير واضحة عند الطباعة بهذا المقاس (نحو {getEffectivePrintDpi(
            currentDimensions.width,
            currentDimensions.height,
            settings,
          )} نقطة/بوصة). يمكنك المتابعة أو اختيار صورة أعلى دقة.
        </p>
      )}
    </div>
  );
}
