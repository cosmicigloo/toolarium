export async function downloadZip(files: Array<{ name: string; blob: Blob }>, zipName: string): Promise<void> {
  if (files.length === 0) throw new Error("There are no files to download.");
  const [{ default: JSZip }, { downloadBlob }] = await Promise.all([import("jszip"), import("./utils")]);
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const file of files) {
    let name = file.name;
    const count = usedNames.get(name) ?? 0;
    if (count > 0) {
      const dot = name.lastIndexOf(".");
      name = dot > 0 ? `${name.slice(0, dot)}-${count + 1}${name.slice(dot)}` : `${name}-${count + 1}`;
    }
    usedNames.set(file.name, count + 1);
    zip.file(name, file.blob);
  }

  const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
  downloadBlob(blob, zipName);
}
