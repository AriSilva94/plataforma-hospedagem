import type { Metadata } from "next";
import { OwnerPage } from "@/components/owner/owner-page";
import { OwnerPaymentConnectionCard } from "@/components/owner/owner-payment-connection-card";

export const metadata: Metadata = { title: "Recebimentos | CliqueQuarto" };

export default async function OwnerPaymentsPage({ searchParams }: PageProps<"/meus-imoveis/recebimentos">) {
  const params = await searchParams;

  return (
    <OwnerPage
      title="Recebimentos"
      description="Conecte sua conta Mercado Pago para receber os pagamentos das reservas dos seus quartos."
      back={{ href: "/meus-imoveis", label: "Meus imóveis" }}
    >
      <OwnerPaymentConnectionCard connectionFailed={params.connection === "failed"} />
    </OwnerPage>
  );
}
