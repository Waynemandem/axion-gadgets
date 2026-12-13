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

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

const W = 1080;
const H = 1920;
const YELLOW = "#ffc400";
const BLACK = "#111111";
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

// "Oyo (Ibadan)" becomes "Ibadan"
const AREAS = DELIVERY_ZONES.map(
  (z) => z.label.match(/\((.+)\)/)?.[1] ?? z.label
).join(", ");

// Draw a photo scaled around the centre of the top area
function place(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  height: number,
  scale: number
) {
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (W - w) / 2, (height - h) / 2, w, h);
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  height: number
) {
  const cover = Math.max(W / img.width, height / img.height);
  const contain = Math.min(W / img.width, height / img.height);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, height);
  ctx.clip();
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, W, height);

  // Fill the space if that only trims the edges. Otherwise show the whole
  // product over a dimmed copy of the same photo, so nothing gets cut off.
  if (contain / cover >= 0.85) {
    place(ctx, img, height, cover);
  } else {
    ctx.globalAlpha = 0.3;
    place(ctx, img, height, cover);
    ctx.globalAlpha = 1;
    place(ctx, img, height, contain);
  }
  ctx.restore();
}

async function buildImage(p: Props["product"]) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // A long name takes a second line, and the photo gives up that space
  ctx.font = `800 76px ${FONT}`;
  const lines = wrap(ctx, p.name, 984, 2);
  const extra = (lines.length - 1) * 84;
  const photoHeight = 1400 - extra;

  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, W, H);

  if (p.image) {
    drawPhoto(ctx, await loadImage(p.image), photoHeight);
  } else {
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, W, photoHeight);
  }

  // Brand tag
  ctx.textAlign = "left";
  ctx.font = `800 36px ${FONT}`;
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  ctx.roundRect(48, 56, ctx.measureText("AXION GADGETS").width + 56, 78, 16);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText("AXION GADGETS", 76, 108);

  // Name
  ctx.fillStyle = BLACK;
  ctx.font = `800 76px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, 48, photoHeight + 90 + i * 84, 984);
  });

  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(p.condition === "used" ? "Used" : "Brand new", 48, 1550);

  ctx.font = `900 144px ${FONT}`;
  ctx.fillText(`₦${p.price.toLocaleString("en-NG")}`, 40, 1696, 990);

  ctx.font = `700 38px ${FONT}`;
  ctx.fillText(
    `${POLICY.warrantyDays}-day warranty • Pickup in Ikeja`,
    48,
    1756,
    984
  );
  ctx.fillText(`Delivery: ${AREAS}`, 48, 1804, 984);

  // Call to action
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  ctx.roundRect(48, 1828, 984, 74, 18);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = YELLOW;
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText("Reply to this status to order", W / 2, 1879);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92)
  );
  if (!blob) throw new Error("Could not create image");
  return blob;
}

export default function StatusShareButton({ product }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function share() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await buildImage(product);
      const file = new File([blob], `${product.slug}.jpg`, {
        type: "image/jpeg",
      });
      const url = `${window.location.origin}/products/${product.slug}`;
      const text = `${product.name} - ₦${product.price.toLocaleString(
        "en-NG"
      )}\nOrder here: ${url}`;

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        setMsg("In WhatsApp, choose My status.");
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${product.slug}.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        setMsg("Image saved. Open WhatsApp, then Status, and add it from your gallery.");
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