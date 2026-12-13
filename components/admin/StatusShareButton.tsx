"use client";

import { useState } from "react";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { POLICY } from "@/lib/policy";

type Props = {
  product: {
    name: string;
    slug: string;
    price: number;
    condition: string;
    image: string | null;
  };
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const W = 1080;
const H = 1920;

// "Oyo (Ibadan)" becomes "Ibadan"
const AREAS = DELIVERY_ZONES.map(
  (z) => z.label.match(/\((.+)\)/)?.[1] ?? z.label
).join(", ");

// The product photo filling a phone screen, with nothing written on it
async function buildImage(p: Props["product"]) {
  if (!p.image) throw new Error("This product has no photo");

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const img = await loadImage(p.image);
  const scale = Math.max(W / img.width, H / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92)
  );
  if (!blob) throw new Error("Could not create image");
  return blob;
}

// Everything the buyer reads goes here, ending with the link
function buildCaption(p: Props["product"]) {
  return [
    `${p.name} (${p.condition === "used" ? "Used" : "Brand new"}) - ₦${p.price.toLocaleString("en-NG")}`,
    `${POLICY.warrantyDays}-day warranty. Pickup in Ikeja or delivery to ${AREAS}.`,
    "",
    "Tap to see more and order 👇",
    `${window.location.origin}/products/${p.slug}`,
  ].join("\n");
}

export default function StatusShareButton({ product }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function share() {
    setBusy(true);
    setMsg(null);
    const text = buildCaption(product);
    // Keep a copy to paste, in case WhatsApp drops the caption.
    // Not awaited, so it can't delay or block the share.
    navigator.clipboard?.writeText(text).catch(() => {});
    try {
      const blob = await buildImage(product);
      const file = new File([blob], `${product.slug}.jpg`, {
        type: "image/jpeg",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        setMsg("Choose My status. If the caption is empty, paste: it's copied.");
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${product.slug}.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        setMsg("Image saved. Add it to your Status, then paste the caption (copied).");
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setMsg(null);
      } else {
        setMsg("Could not create the image. Check the product photo and try again.");
      }
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={share}
        disabled={busy}
        className="rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-semibold text-green-700 disabled:opacity-40"
      >
        {busy ? "Preparing..." : "Share to WhatsApp Status"}
      </button>
      {msg && <span className="text-xs text-[var(--muted)]">{msg}</span>}
    </div>
  );
}