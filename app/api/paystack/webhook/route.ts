import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyOrder } from "@/lib/orders";

// Paystack signs the raw body with your secret key (HMAC SHA-512)
function isFromPaystack(raw: string, signature: string | null) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;

  const expected = Buffer.from(
    createHmac("sha512", secret).update(raw).digest("hex")
  );
  const received = Buffer.from(signature);

  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

export async function POST(req: Request) {
  // Read the text first: the signature covers the exact bytes sent
  const raw = await req.text();

  if (!isFromPaystack(raw, req.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: unknown } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const reference = event.data?.reference;

  if (event.event === "charge.success" && typeof reference === "string") {
    // verifyOrder re-checks with Paystack and only marks an order paid once
    const result = await verifyOrder(reference);

    // An error response makes Paystack send the event again later
    if (result.state === "pending") {
      return NextResponse.json({ error: "Not confirmed yet" }, { status: 503 });
    }
  }

  return NextResponse.json({ received: true });
}
