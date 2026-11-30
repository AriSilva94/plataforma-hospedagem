import type { Metadata } from "next";
import { PageNotice } from "@/components/page-notice";
import { ReservationPayment } from "@/components/reservation-payment";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/current-user";
import { loginHref } from "@/lib/return-path";

export const metadata: Metadata = { title: "Reserva | CliqueQuarto" };

export default async function ReservationPage({ params }: PageProps<"/reservas/[reservationId]">) {
  const [{ reservationId }, { user, unavailable }] = await Promise.all([params, getCurrentUser()]);

  if (!user) {
    return (
      <>
        <SiteHeader user={user} />
        {unavailable ? (
          <PageNotice title="Reserva" description="Não foi possível carregar seus dados agora. Tente novamente em alguns instantes." actionLabel="Tentar novamente" actionHref={`/reservas/${reservationId}`} />
        ) : (
          <PageNotice title="Reserva" description="Entre para ver suas reservas." actionLabel="Ir para entrar" actionHref={loginHref(`/reservas/${reservationId}`)} />
        )}
      </>
    );
  }

  return (
    <>
      <SiteHeader user={user} />
      <main className="mx-auto w-full max-w-3xl px-6 pt-8 pb-28 md:pt-12 md:pb-16">
        <ReservationPayment reservationId={reservationId} />
      </main>
    </>
  );
}
