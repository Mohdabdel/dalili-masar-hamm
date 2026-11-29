import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Plus, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VisualToolImage } from "./VisualToolImage";
import { VisualToolImagePicker } from "./VisualToolImagePicker";
import { VisualToolPreview } from "./VisualToolPreview";
import { getVisualToolOutputSettings } from "@/lib/visual-tools/output";
import { prepareVisualToolPrint } from "@/lib/visual-tools/print-preparation";
import { resolveItemImage } from "@/lib/visual-tools/resolve-image";
import {
  addItem,
  moveItem,
  removeItem,
  toggleItemHidden,
  updateItem,
  updateProject,
} from "@/lib/visual-tools/store";
import {
  getToolMeta,
  type VisualToolCardsPerPage,
  type VisualToolOrientation,
  type VisualToolOutputSettings,
  type VisualToolProject,
} from "@/lib/visual-tools/types";

/**
 * النواة الوحيدة لتحرير كل أدوات الوسائل الداعمة (الخمس).
 * الحفظ تلقائي في مخزن الأسرة المحلي عند كل تعديل.
 */
export function VisualToolEditor({ project }: { project: VisualToolProject }) {
  const meta = getToolMeta(project.type);
  const items = [...project.items].sort((a, b) => a.sortOrder - b.sortOrder);
  const outputSettings = getVisualToolOutputSettings(project);
  const previewRef = useRef<HTMLDivElement>(null);
  const printLockRef = useRef(false);
  const [printing, setPrinting] = useState(false);
  const [printMessage, setPrintMessage] = useState<{
    kind: "preparing" | "error";
    text: string;
  } | null>(null);

  function updateOutput(patch: Partial<VisualToolOutputSettings>) {
    updateProject(project.id, {
      outputSettings: { ...outputSettings, ...patch },
    });
  }

  async function handlePrint() {
    if (printLockRef.current) return;
    printLockRef.current = true;
    setPrinting(true);
    setPrintMessage({ kind: "preparing", text: "جارٍ تجهيز جميع الصور والخطوط للطباعة…" });
    try {
      if (!previewRef.current) throw new Error("المعاينة غير جاهزة بعد. حاولوا مرة أخرى.");
      await prepareVisualToolPrint(previewRef.current);
      setPrintMessage(null);
      window.print();
    } catch (error) {
      setPrintMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "تعذّر تجهيز الطباعة. حاولوا مرة أخرى.",
      });
    } finally {
      printLockRef.current = false;
      setPrinting(false);
    }
  }

  return (
    <div className="visual-tool-editor space-y-4">
      <style>{`@page { size: A4 ${outputSettings.orientation}; margin: 8mm; }`}</style>
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm print:hidden">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="vt-title" className="text-sm font-semibold">
              اسم الأداة
            </Label>
            <Input
              id="vt-title"
              value={project.title}
              onChange={(e) => updateProject(project.id, { title: e.target.value })}
              className="min-h-11 text-right"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">اتجاه صفحة A4</Label>
            <Select
              value={outputSettings.orientation}
              onValueChange={(value) =>
                updateOutput({ orientation: value as VisualToolOrientation })
              }
            >
              <SelectTrigger dir="rtl" className="min-h-11 text-right" aria-label="اتجاه صفحة A4">
                <SelectValue />
              </SelectTrigger>
              <SelectContent dir="rtl">
                <SelectItem value="portrait">طولي</SelectItem>
                <SelectItem value="landscape">عرضي</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">البطاقات في الصفحة</Label>
            <Select
              value={String(outputSettings.cardsPerPage)}
              onValueChange={(value) =>
                updateOutput({ cardsPerPage: Number(value) as VisualToolCardsPerPage })
              }
            >
              <SelectTrigger dir="rtl" className="min-h-11 text-right" aria-label="البطاقات في الصفحة">
                <SelectValue />
              </SelectTrigger>
              <SelectContent dir="rtl">
                <SelectItem value="4">4 بطاقات</SelectItem>
                <SelectItem value="6">6 بطاقات</SelectItem>
                <SelectItem value="8">8 بطاقات</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          تظهر الصور كاملة دون قص. تؤثر خيارات A4 في المعاينة والطباعة فقط، ولا تغيّر ملفات الصور.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          يُحفظ كل تعديل ناجح على هذا الجهاز فقط؛ لا تُزامَن الأدوات بين الأجهزة. عند تعذّر الحفظ تظهر رسالة تنبيه.
        </p>
      </div>

      <Tabs defaultValue="edit" dir="rtl" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 print:hidden">
          <TabsTrigger value="edit" className="min-h-11 text-xs font-semibold">
            التحرير
          </TabsTrigger>
          <TabsTrigger value="preview" className="min-h-11 text-xs font-semibold">
            المعاينة
          </TabsTrigger>
        </TabsList>

        <TabsContent value="edit" className="space-y-3 print:hidden">
          {items.map((item, idx) => {
            const src = resolveItemImage(item);
            return (
              <div
                key={item.id}
                className={`rounded-2xl border border-border bg-card p-3 shadow-sm ${
                  item.hidden ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  {src ? (
                    <div className="w-20 shrink-0">
                      <VisualToolImage
                        src={src}
                        alt={item.text || `${meta.itemLabelAr} ${idx + 1}`}
                        settings={outputSettings}
                        frameClassName="h-20 w-20"
                        eager={false}
                      />
                    </div>
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-muted text-[10px] text-muted-foreground">
                      بدون صورة
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <Label htmlFor={`item-${item.id}`} className="text-xs text-muted-foreground">
                      {meta.itemLabelAr} {idx + 1}
                    </Label>
                    <Input
                      id={`item-${item.id}`}
                      value={item.text}
                      onChange={(e) => updateItem(project.id, item.id, { text: e.target.value })}
                      placeholder="اكتب نصًا واضحًا"
                      className="min-h-11 text-right"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <VisualToolImagePicker
                        current={item}
                        onSelect={(value) => updateItem(project.id, item.id, value)}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => toggleItemHidden(project.id, item.id)}
                      >
                        {item.hidden ? (
                          <>
                            <EyeOff className="h-4 w-4" /> مخفي
                          </>
                        ) : (
                          <>
                            <Eye className="h-4 w-4" /> ظاهر
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="تحريك لأعلى"
                        onClick={() => moveItem(project.id, item.id, -1)}
                        disabled={idx === 0}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="تحريك لأسفل"
                        onClick={() => moveItem(project.id, item.id, 1)}
                        disabled={idx === items.length - 1}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="حذف العنصر"
                        className="text-destructive"
                        onClick={() => {
                          if (window.confirm("حذف هذا العنصر؟ لا يمكن التراجع عن الحذف.")) {
                            removeItem(project.id, item.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          <Button
            type="button"
            variant="secondary"
            className="min-h-12 w-full gap-2 text-sm font-semibold"
            onClick={() => addItem(project.id)}
          >
            <Plus className="h-4 w-4" />
            {meta.addLabelAr}
          </Button>
        </TabsContent>

        <TabsContent value="preview" className="space-y-3 print:block">
          <div ref={previewRef} className="visual-tool-print-root">
            <VisualToolPreview project={project} />
          </div>
          {printMessage && (
            <p
              role={printMessage.kind === "error" ? "alert" : "status"}
              className={`text-sm print:hidden ${
                printMessage.kind === "error" ? "text-destructive" : "text-muted-foreground"
              }`}
            >
              {printMessage.text}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="min-h-12 w-full gap-2 print:hidden"
            disabled={printing}
            onClick={() => void handlePrint()}
          >
            {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
            {printing ? "جارٍ تجهيز الطباعة" : "طباعة أو حفظ PDF"}
          </Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}
