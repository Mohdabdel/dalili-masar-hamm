import {
  getVisualToolGridColumns,
  getVisualToolOutputSettings,
  paginateVisualToolItems,
} from "@/lib/visual-tools/output";
import { resolveItemImage } from "@/lib/visual-tools/resolve-image";
import type { VisualToolProject } from "@/lib/visual-tools/types";
import { VisualToolImage } from "./VisualToolImage";

/** معاينة A4 موحّدة لكل الأدوات؛ الصفحات نفسها هي مخرج الطباعة. */
export function VisualToolPreview({ project }: { project: VisualToolProject }) {
  const settings = getVisualToolOutputSettings(project);
  const pages = paginateVisualToolItems(project.items, settings);
  const columns = getVisualToolGridColumns(settings);
  const numbered = project.type === "visual_sequence" || project.type === "custom_participation";

  if (pages.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        لا توجد عناصر ظاهرة بعد. أضف عنصرًا لتظهر المعاينة.
      </p>
    );
  }

  return (
    <div dir="rtl" className="visual-tool-preview space-y-5">
      {pages.map((pageItems, pageIndex) => (
        <section
          key={pageItems.map((item) => item.id).join(":")}
          aria-label={`صفحة ${pageIndex + 1} من ${pages.length}`}
          data-page={pageIndex + 1}
          data-orientation={settings.orientation}
          data-cards-per-page={settings.cardsPerPage}
          className="visual-tool-sheet rounded-xl border border-border bg-card p-3 shadow-sm sm:p-5"
        >
          <h2 className="visual-tool-document-title mb-3 break-words text-center text-lg font-bold text-foreground">
            {project.title}
          </h2>
          <p className="mb-3 text-center text-[11px] text-muted-foreground print:hidden">
            صفحة {pageIndex + 1} من {pages.length}
          </p>
          <div
            className="visual-tool-card-grid grid gap-3"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {pageItems.map((item, itemIndex) => {
              const src = resolveItemImage(item);
              const number = pageIndex * settings.cardsPerPage + itemIndex + 1;
              return (
                <figure
                  key={item.id}
                  data-visual-tool-card={item.id}
                  className="visual-tool-card m-0 flex min-w-0 flex-col rounded-xl border border-border bg-card p-2"
                >
                  {src ? (
                    <VisualToolImage
                      src={src}
                      alt={item.text ? `صورة: ${item.text}` : `صورة العنصر ${number}`}
                      settings={settings}
                      showResolutionWarning
                    />
                  ) : (
                    <div className="visual-tool-image-frame flex items-center justify-center rounded-lg bg-muted p-2 text-xs text-muted-foreground">
                      بدون صورة
                    </div>
                  )}
                  <figcaption className="flex flex-1 items-start gap-2 px-1 pb-1 pt-2 text-right">
                    {numbered && (
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {number}
                      </span>
                    )}
                    <span className="visual-tool-card-text min-w-0 whitespace-pre-wrap break-words text-base font-bold leading-snug text-foreground">
                      {item.text || "—"}
                    </span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
