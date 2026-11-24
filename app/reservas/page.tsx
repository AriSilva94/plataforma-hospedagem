import type { Metadata } from "next";
import Link from "next/link";
import { PageNotice } from "@/components/page-notice";
import { ReservationCard } from "@/components/reservation-card";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/current-user";
import { reservationListSchema } from "@/lib/reservations";
import { loginHref } from "@/lib/return-path";
import { getApiData } from "@/lib/server-api";

export const metadata: Metadata = { title: "Minhas reservas | CliqueQuarto" };

export default async function ReservationsPage() {
  const { user, unavailable } = await getCurrentUser();

  if (!user) {
    return (
      <>
        <SiteHeader user={user} />
        {unavailable ? (
          <PageNotice title="Minhas reservas" description="Não foi possível carregar seus dados agora. Tente novamente em alguns instantes." actionLabel="Tentar novamente" actionHref="/reservas" />
        ) : (
          <PageNotice title="Minhas reservas" description="Entre para ver suas reservas." actionLabel="Ir para entrar" actionHref={loginHref("/reservas")} />
        )}
      </>
    );
  }

  const result = await getApiData("/reservations", reservationListSchema);

  if (result.status !== "ok") {
    return (
      <>
        <SiteHeader user={user} />
        <PageNotice title="Minhas reservas" description="Não foi possível carregar suas reservas agora. Tente novamente em alguns instantes." actionLabel="Tentar novamente" actionHref="/reservas" />
      </>
    );
  }

  const { items } = result.data;

  return (
    <>
      <SiteHeader user={user} />
      <main className="mx-auto w-full max-w-360 px-6 pt-8 pb-28 md:px-10 md:pt-12 md:pb-16 lg:px-12">
        <h1 className="text-3xl font-extrabold tracking-tight text-(--text-primary)">Minhas reservas</h1>
        {items.length === 0 ? (
          <section className="mt-6 rounded-2xl border border-dashed border-(--border) p-8 text-center">
            <h2 className="text-lg font-bold text-(--text-primary)">Você ainda não tem reservas.</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-(--text-secondary)">
              Escolha um quarto, selecione as datas e reserve em poucos minutos.
            </p>
            <Link
              href="/anuncios"
              className="mt-6 inline-flex min-h-11 items-center rounded-2xl bg-(--primary) px-5 text-sm font-bold text-(--on-primary) transition-colors hover:bg-(--primary-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)"
            >
              Ver quartos disponíveis
            </Link>
          </section>
        ) : (
          <ul className="mt-6 grid gap-4 lg:grid-cols-2">
            {items.map((reservation) => (
              <li key={reservation.id}>
                <ReservationCard reservation={reservation} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
