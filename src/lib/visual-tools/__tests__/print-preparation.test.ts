import { describe, expect, it } from "vitest";
import {
  prepareVisualToolPrint,
  waitForVisualToolFonts,
  waitForVisualToolImages,
} from "../print-preparation";

type FakeImage = HTMLImageElement & { emit: (type: "load" | "error") => void };

function fakeImage(complete: boolean, naturalWidth: number): FakeImage {
  const listeners = new Map<string, () => void>();
  const image = {
    complete,
    naturalWidth,
    loading: "lazy",
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
    emit: (type: "load" | "error") => listeners.get(type)?.(),
  };
  return image as unknown as FakeImage;
}

describe("visual tool print preparation", () => {
  it("marks already loaded images eager and resolves", async () => {
    const image = fakeImage(true, 800);
    await expect(waitForVisualToolImages([image])).resolves.toBeUndefined();
    expect(image.loading).toBe("eager");
  });

  it("waits for a pending image instead of printing early", async () => {
    const image = fakeImage(false, 0);
    let settled = false;
    const pending = waitForVisualToolImages([image]).then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    Object.defineProperties(image, {
      complete: { value: true },
      naturalWidth: { value: 1200 },
    });
    image.emit("load");
    await pending;
    expect(settled).toBe(true);
  });

  it("rejects a broken image with a clear Arabic message", async () => {
    const image = fakeImage(true, 0);
    await expect(waitForVisualToolImages([image])).rejects.toThrow("تعذّر تحميل صورة واحدة");
  });

  it("checks later-page images and reports all failures", async () => {
    const loaded = fakeImage(true, 900);
    const failedA = fakeImage(true, 0);
    const failedB = fakeImage(true, 0);
    await expect(waitForVisualToolImages([loaded, failedA, failedB])).rejects.toThrow("2 صور");
  });

  it("waits for fonts and reports font failure", async () => {
    await expect(
      waitForVisualToolFonts({ ready: Promise.resolve({} as FontFaceSet) }),
    ).resolves.toBeUndefined();
    await expect(
      waitForVisualToolFonts({ ready: Promise.reject(new Error("font failed")) }),
    ).rejects.toThrow("تعذّر تجهيز الخطوط");
  });

  it("prepares every image returned by the print root", async () => {
    const images = [fakeImage(true, 500), fakeImage(true, 700)];
    const root = {
      querySelectorAll: (selector: string) => {
        expect(selector).toBe("img");
        return images;
      },
    } as unknown as ParentNode;
    await expect(prepareVisualToolPrint(root)).resolves.toBeUndefined();
    expect(images.every((image) => image.loading === "eager")).toBe(true);
  });
});
