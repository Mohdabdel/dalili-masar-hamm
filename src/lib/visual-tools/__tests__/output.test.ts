import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VisualToolPreview } from "@/components/visual-tools/VisualToolPreview";
import {
  DEFAULT_VISUAL_TOOL_OUTPUT,
  getEffectivePrintDpi,
  getVisualToolGridColumns,
  getVisualToolOutputSettings,
  isLowResolutionForPrint,
  normalizeVisualToolOutputSettings,
  paginateVisualToolItems,
} from "../output";
import type {
  VisualToolItem,
  VisualToolOutputSettings,
  VisualToolProject,
} from "../types";

function item(id: string, sortOrder: number, hidden = false): VisualToolItem {
  return {
    id,
    projectId: "project-1",
    sortOrder,
    hidden,
    text: `عبارة ${id}`,
    imageSource: "url",
    imageAssetId: null,
    imageUrl: `data:image/png;base64,${id}`,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function project(
  items: VisualToolItem[],
  outputSettings?: VisualToolOutputSettings,
): VisualToolProject {
  return {
    id: "project-1",
    userId: "guest",
    type: "visual_sequence",
    title: "أداة اختبار",
    layout: "list",
    outputSettings,
    linkedRoutineId: null,
    items,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("visual tool A4 output", () => {
  it("uses four portrait cards for legacy projects without output settings", () => {
    expect(getVisualToolOutputSettings(project([]))).toEqual({
      orientation: "portrait",
      cardsPerPage: 4,
    });
    expect(DEFAULT_VISUAL_TOOL_OUTPUT.cardsPerPage).toBe(4);
  });

  it("normalizes invalid optional settings without changing valid choices", () => {
    expect(
      normalizeVisualToolOutputSettings({ orientation: "wide", cardsPerPage: 5 } as never),
    ).toEqual({ orientation: "portrait", cardsPerPage: 4 });
    expect(normalizeVisualToolOutputSettings({ orientation: "landscape", cardsPerPage: 8 })).toEqual({
      orientation: "landscape",
      cardsPerPage: 8,
    });
  });

  it.each([
    [1, 4, [1]],
    [4, 4, [4]],
    [6, 4, [4, 2]],
    [8, 4, [4, 4]],
    [9, 4, [4, 4, 1]],
    [12, 4, [4, 4, 4]],
    [9, 6, [6, 3]],
    [12, 8, [8, 4]],
  ])("paginates %i items at %i per page as %j", (count, cardsPerPage, expected) => {
    const pages = paginateVisualToolItems(
      Array.from({ length: count }, (_, index) => item(`item-${index}`, index)),
      { orientation: "portrait", cardsPerPage: cardsPerPage as 4 | 6 | 8 },
    );
    expect(pages.map((page) => page.length)).toEqual(expected);
    expect(pages.flat().map((entry) => entry.id)).toEqual(
      Array.from({ length: count }, (_, index) => `item-${index}`),
    );
  });

  it("sorts by sortOrder and excludes hidden items before pagination", () => {
    const pages = paginateVisualToolItems(
      [item("third", 2), item("hidden", 1, true), item("first", 0), item("fourth", 3), item("fifth", 4)],
      { orientation: "portrait", cardsPerPage: 4 },
    );
    expect(pages).toHaveLength(1);
    expect(pages[0]?.map((entry) => entry.id)).toEqual(["first", "third", "fourth", "fifth"]);
  });

  it("uses two portrait columns and three or four landscape columns", () => {
    expect(getVisualToolGridColumns({ orientation: "portrait", cardsPerPage: 8 })).toBe(2);
    expect(getVisualToolGridColumns({ orientation: "landscape", cardsPerPage: 6 })).toBe(3);
    expect(getVisualToolGridColumns({ orientation: "landscape", cardsPerPage: 8 })).toBe(4);
  });

  it("warns about a 300px square image at four-card portrait size", () => {
    const settings: VisualToolOutputSettings = { orientation: "portrait", cardsPerPage: 4 };
    expect(isLowResolutionForPrint(300, 300, settings)).toBe(true);
    expect(getEffectivePrintDpi(300, 300, settings)).toBe(115);
  });

  it("accepts a high-resolution image and flags missing dimensions", () => {
    const settings: VisualToolOutputSettings = { orientation: "portrait", cardsPerPage: 4 };
    expect(isLowResolutionForPrint(1200, 1200, settings)).toBe(false);
    expect(isLowResolutionForPrint(0, 1200, settings)).toBe(true);
  });

  it("renders the actual preview as eager contain images, visible text and complete pages", () => {
    const longText = "هذه عبارة عربية طويلة تبقى كاملة داخل البطاقة ولا تُختصر عند تجهيز الصفحة للطباعة";
    const items = Array.from({ length: 9 }, (_, index) => ({
      ...item(`visible-${index}`, index),
      text: index === 8 ? longText : `العبارة ${index + 1}`,
    }));
    items.push({ ...item("hidden-item", 9, true), text: "عبارة مخفية لا تظهر" });
    const html = renderToStaticMarkup(createElement(VisualToolPreview, { project: project(items) }));
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('data-page="3"');
    expect(html).toContain("object-contain");
    expect(html).not.toContain("object-cover");
    expect(html).toContain('loading="eager"');
    expect(html).toContain(longText);
    expect(html).not.toContain("عبارة مخفية لا تظهر");
    expect(html).toContain('data-cards-per-page="4"');
    expect(html).toContain('data-orientation="portrait"');
  });
});
