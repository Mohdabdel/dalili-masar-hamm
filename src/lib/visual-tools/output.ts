import type {
  VisualToolItem,
  VisualToolOutputSettings,
  VisualToolOrientation,
} from "./types";

export const DEFAULT_VISUAL_TOOL_OUTPUT: VisualToolOutputSettings = {
  orientation: "portrait",
  cardsPerPage: 4,
};

export const MINIMUM_PRINT_DPI = 150;

const VALID_ORIENTATIONS: VisualToolOrientation[] = ["portrait", "landscape"];
const VALID_CARDS_PER_PAGE = [4, 6, 8] as const;

/** قراءة متسامحة مع المشاريع المحفوظة قبل إضافة إعدادات الإخراج. */
export function normalizeVisualToolOutputSettings(
  settings?: Partial<VisualToolOutputSettings> | null,
): VisualToolOutputSettings {
  return {
    orientation:
      settings?.orientation && VALID_ORIENTATIONS.includes(settings.orientation)
        ? settings.orientation
        : DEFAULT_VISUAL_TOOL_OUTPUT.orientation,
    cardsPerPage:
      settings?.cardsPerPage &&
      VALID_CARDS_PER_PAGE.includes(settings.cardsPerPage as 4 | 6 | 8)
        ? settings.cardsPerPage
        : DEFAULT_VISUAL_TOOL_OUTPUT.cardsPerPage,
  };
}

export function getVisualToolOutputSettings(project: {
  outputSettings?: VisualToolOutputSettings;
}): VisualToolOutputSettings {
  return normalizeVisualToolOutputSettings(project.outputSettings);
}

export function getVisualToolGridColumns(settings: VisualToolOutputSettings): 2 | 3 | 4 {
  if (settings.orientation === "landscape") {
    if (settings.cardsPerPage === 8) return 4;
    if (settings.cardsPerPage === 6) return 3;
  }
  return 2;
}

/** ترتيب ثابت، استبعاد المخفي، ثم تقسيم بلا صفحات فارغة. */
export function paginateVisualToolItems(
  items: VisualToolItem[],
  settings: VisualToolOutputSettings,
): VisualToolItem[][] {
  const visible = items
    .filter((item) => !item.hidden)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const pages: VisualToolItem[][] = [];
  for (let index = 0; index < visible.length; index += settings.cardsPerPage) {
    pages.push(visible.slice(index, index + settings.cardsPerPage));
  }
  return pages;
}

/**
 * مساحة إطار الصورة في الطباعة. تُستخدم لحساب وضوح الصورة بعد contain،
 * ولا تؤدي إلى تغيير ملف الصورة أو أبعاده الأصلية.
 */
export function getVisualToolImageBoxMm(settings: VisualToolOutputSettings): {
  width: number;
  height: number;
} {
  const pageWidth = settings.orientation === "portrait" ? 210 : 297;
  const columns = getVisualToolGridColumns(settings);
  const horizontalGap = 4;
  const pageMargin = 8;
  const height =
    settings.cardsPerPage === 4
      ? settings.orientation === "portrait"
        ? 66
        : 62
      : settings.cardsPerPage === 6
        ? 48
        : settings.orientation === "portrait"
          ? 33
          : 48;
  return {
    width: (pageWidth - pageMargin * 2 - horizontalGap * (columns - 1)) / columns,
    height,
  };
}

/** الدقة الفعلية للصورة داخل إطار contain؛ 150 نقطة/بوصة حد إرشادي غير معطل. */
export function getEffectivePrintDpi(
  naturalWidth: number,
  naturalHeight: number,
  settings: VisualToolOutputSettings,
): number {
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0
  ) {
    return 0;
  }
  const box = getVisualToolImageBoxMm(settings);
  return Math.floor(
    25.4 * Math.max(naturalWidth / box.width, naturalHeight / box.height),
  );
}

export function isLowResolutionForPrint(
  naturalWidth: number,
  naturalHeight: number,
  settings: VisualToolOutputSettings,
): boolean {
  return getEffectivePrintDpi(naturalWidth, naturalHeight, settings) < MINIMUM_PRINT_DPI;
}
