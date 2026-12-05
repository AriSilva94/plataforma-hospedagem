import { z } from "@/lib/zod";

export const ownerPaymentConnectionSchema = z.object({
  status: z.enum(["NOT_CONNECTED", "CONNECTED", "REAUTH_REQUIRED"]),
  sellerId: z.string().nullable(),
  expiresAt: z.iso.datetime().nullable(),
  testConnection: z.boolean().optional().default(false),
});

export type OwnerPaymentConnection = z.infer<typeof ownerPaymentConnectionSchema>;

const PIX_FEE_RATE = 0.0099;

export function estimatedNetCents(cents: number): number {
  return cents - Math.round(cents * PIX_FEE_RATE);
}

const authorizationResponseSchema = z.object({ authorizationUrl: z.url() });
const authorizationHosts = ["auth.mercadopago.com.br", "auth.mercadopago.com"];

export function getMercadoPagoAuthorizationUrl(body: unknown): string {
  const parsed = authorizationResponseSchema.safeParse(body);
  if (parsed.success) {
    const url = new URL(parsed.data.authorizationUrl);
    if (url.protocol === "https:" && authorizationHosts.includes(url.hostname) && !url.username && !url.password && !url.port) {
      return url.href;
    }
  }
  throw new Error("Não foi possível iniciar a conexão com o Mercado Pago. Tente novamente.");
}
