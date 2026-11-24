import type { Metadata } from "next";
import { OwnerPage } from "@/components/owner/owner-page";
import { OwnerReservationList } from "@/components/owner/owner-reservation-list";

export const metadata: Metadata = { title: "Reservas recebidas | CliqueQuarto" };

export default function OwnerReservationsPage() {
  return (
    <OwnerPage
      title="Reservas recebidas"
      description="Acompanhe as reservas dos seus quartos. Elas são confirmadas automaticamente depois do pagamento."
      back={{ href: "/meus-imoveis", label: "Meus imóveis" }}
    >
      <OwnerReservationList />
    </OwnerPage>
  );
}
