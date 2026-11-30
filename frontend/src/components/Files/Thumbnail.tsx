import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import pdfIcon from "../../assets/images/pdf-red.svg";

// In-memory cache so going back to the files page doesn't re-download every file.
const cache = new Map<string, string>();

// First page of the file, rendered only once the row scrolls into view.
const Thumbnail = ({ fileId, version }: { fileId: number; version: string }) => {
  const key = `${fileId}:${version}`;
  const [src, setSrc] = useState<string | null>(cache.get(key) ?? null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (src || !ref.current) return;
    let cancelled = false;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try {
        const { renderThumbnail } = await import("../../lib/pdf");
        const blob = await api.getFileContent(fileId);
        const url = await renderThumbnail(await blob.arrayBuffer());
        cache.set(key, url);
        if (!cancelled) setSrc(url);
      } catch {
        // Keep the generic icon if the file can't be rendered.
      }
    });
    observer.observe(ref.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [fileId, key, src]);

  return (
    <div
      ref={ref}
      className="flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden rounded bg-white shadow-sm"
    >
      <img src={src ?? pdfIcon} alt="" className={src ? "w-full" : "w-7"} />
    </div>
  );
};

export default Thumbnail;
