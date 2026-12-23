"use client";

import { useEffect, useState } from "react";
import { getStore, type ImageRef, type ImageSize } from "@/lib/data";
import { ImageIcon } from "./icons";

function Placeholder({ className }: { className: string }) {
  return (
    <span className={`flex items-center justify-center bg-line/50 text-muted ${className}`}>
      <ImageIcon className="size-1/3 max-h-10 max-w-10" />
    </span>
  );
}

function LoadedImage({ image, alt, size, className }: { image: ImageRef; alt: string; size: ImageSize; className: string }) {
  // Paths and web addresses can be shown at once; uploaded images are looked up first.
  const [url, setUrl] = useState<string | null>(image.startsWith("img_") ? null : image);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    getStore()
      .getImageUrl(image, size)
      .then((found) => {
        if (!current) return;
        if (found) setUrl(found);
        else setFailed(true);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [image, size]);

  if (!url || failed) return <Placeholder className={className} />;
  return (
    // Images can come from browser storage, which next/image can't optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`object-cover ${className}`} />
  );
}

/** Any picture in the catalogue, with a neutral placeholder when there is none. */
export function ShopImage({
  image,
  alt = "",
  size = "thumb",
  className = "",
}: {
  image: ImageRef | null;
  alt?: string;
  size?: ImageSize;
  className?: string;
}) {
  if (!image) return <Placeholder className={className} />;
  return <LoadedImage key={`${image}:${size}`} {...{ image, alt, size, className }} />;
}
