import { estimatedNetCents } from "@/lib/owner-payment-connection";
import { roomSchema } from "@/lib/owner-forms";
import { formatCents } from "@/lib/properties";

export function NetPriceEstimate({ price }: { price: string }) {
  const parsed = roomSchema.shape.price.safeParse(price);
  if (!parsed.success) return null;
  return (
    <p className="mt-1.5 text-xs leading-relaxed text-(--text-secondary)">
      Você recebe cerca de <span className="font-semibold text-(--text-primary) tabular-nums">{formatCents(estimatedNetCents(parsed.data))}</span> por noite após a
      taxa do Mercado Pago (0,99% no Pix).
    </p>
  );
}
