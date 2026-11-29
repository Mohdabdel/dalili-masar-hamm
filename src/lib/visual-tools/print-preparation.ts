function waitForImage(image: HTMLImageElement): Promise<void> {
  image.loading = "eager";
  if (image.complete) {
    return image.naturalWidth > 0
      ? Promise.resolve()
      : Promise.reject(new Error("image-failed"));
  }

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      image.removeEventListener("load", onLoad);
      image.removeEventListener("error", onError);
    };
    const onLoad = () => {
      cleanup();
      if (image.naturalWidth > 0) resolve();
      else reject(new Error("image-failed"));
    };
    const onError = () => {
      cleanup();
      reject(new Error("image-failed"));
    };
    image.addEventListener("load", onLoad, { once: true });
    image.addEventListener("error", onError, { once: true });
  });
}

/** يحمّل كل صور الصفحات، بما فيها الصفحات اللاحقة، ويرفض أي صورة فاشلة. */
export async function waitForVisualToolImages(
  images: HTMLImageElement[],
): Promise<void> {
  const results = await Promise.allSettled(images.map((image) => waitForImage(image)));
  const failed = results.filter((result) => result.status === "rejected").length;
  if (failed > 0) {
    throw new Error(
      `تعذّر تحميل ${failed === 1 ? "صورة واحدة" : `${failed} صور`}. راجعوا الصور الظاهرة ثم حاولوا الطباعة مرة أخرى.`,
    );
  }
}

export async function waitForVisualToolFonts(
  fonts?: Pick<FontFaceSet, "ready">,
): Promise<void> {
  if (!fonts) return;
  try {
    await fonts.ready;
  } catch {
    throw new Error("تعذّر تجهيز الخطوط للطباعة. حاولوا مرة أخرى بعد تحميل الصفحة.");
  }
}

/** تجهيز حقيقي قبل window.print، دون لقطات شاشة أو تحويل للتخطيط. */
export async function prepareVisualToolPrint(root: ParentNode): Promise<void> {
  const images = Array.from(root.querySelectorAll("img"));
  await waitForVisualToolImages(images);
  await waitForVisualToolFonts(
    typeof document === "undefined" ? undefined : document.fonts,
  );
}
