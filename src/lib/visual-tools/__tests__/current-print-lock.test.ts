import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

// Exercise the function extracted from the CURRENT downloaded editor, not a copy
// of its algorithm. React/UI bindings are replaced with deterministic test seams.
const editorPath = new URL("../../../components/visual-tools/VisualToolEditor.tsx", import.meta.url);
const source = ts.createSourceFile("VisualToolEditor.tsx", readFileSync(editorPath, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let fn = "";
function visit(node: ts.Node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === "handlePrint") fn = node.getText(source);
  ts.forEachChild(node, visit);
}
visit(source);
if (!fn) throw new Error("Current editor print handler not found");
const functionJs = ts.transpileModule(fn, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
function harness(prepare: () => Promise<void>, print = vi.fn()) {
  const lock = { current: false };
  const setPrinting = vi.fn();
  const setMessage = vi.fn();
  const handler = new Function("printLockRef", "previewRef", "setPrinting", "setPrintMessage", "prepareVisualToolPrint", "window", functionJs + "\nreturn handlePrint;")(
    lock, { current: {} }, setPrinting, setMessage, prepare, { print },
  ) as () => Promise<void>;
  return { lock, setPrinting, setMessage, print, handler };
}
describe("current editor immediate print lock", () => {
  it("ignores a second click while image preparation is pending", async () => {
    let release!: () => void;
    const prepare = vi.fn(() => new Promise<void>((resolve) => { release = resolve; }));
    const h = harness(prepare);
    const first = h.handler();
    await h.handler();
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(h.print).not.toHaveBeenCalled();
    expect(h.lock.current).toBe(true);
    release();
    await first;
    expect(h.print).toHaveBeenCalledTimes(1);
    expect(h.lock.current).toBe(false);
    expect(h.setPrinting).toHaveBeenLastCalledWith(false);
  });
  it("releases the lock after preparation failure so a retry can succeed", async () => {
    const prepare = vi.fn().mockRejectedValueOnce(new Error("فشل الصورة")).mockResolvedValue(undefined);
    const h = harness(prepare);
    await h.handler();
    expect(h.print).not.toHaveBeenCalled();
    expect(h.setMessage).toHaveBeenCalledWith({ kind: "error", text: "فشل الصورة" });
    expect(h.lock.current).toBe(false);
    await h.handler();
    expect(h.print).toHaveBeenCalledTimes(1);
  });
  it("releases the lock if the browser rejects the print request", async () => {
    const print = vi.fn(() => { throw new Error("print unavailable"); });
    const h = harness(async () => {}, print);
    await h.handler();
    expect(h.lock.current).toBe(false);
    expect(h.setPrinting).toHaveBeenLastCalledWith(false);
    expect(h.setMessage).toHaveBeenCalledWith({ kind: "error", text: "print unavailable" });
  });
});
