import { useEffect, useRef, useState } from "react";
import { PUBLISHED_APP_ORIGIN } from "@/lib/tonconnect";

/** Same-origin first; falls back to the published address when the image failed, including before hydration. */
export function GameCoverImage({ src, alt }: { src: string; alt: string; eager?: boolean }) {
  const [retry, setRetry] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const publicSrc = src.startsWith("/") ? `${PUBLISHED_APP_ORIGIN}${src}` : src;
  useEffect(() => {
    const el = image.current;
    if (el && el.complete && el.naturalWidth === 0 && publicSrc !== src) setRetry(true);
  }, [publicSrc, src]);
  return <img
    ref={image}
    src={retry ? publicSrc : src}
    alt={alt}
    loading="eager"
    decoding="async"
    onError={() => { if (!retry && publicSrc !== src) setRetry(true); }}
  />;
}
