import Link from "next/link";
import { z } from "@/lib/zod";
import { OwnerDataNotice } from "@/components/owner/owner-notice";
import { OwnerPage } from "@/components/owner/owner-page";
import { OwnerPropertiesGrid } from "@/components/owner/owner-properties-grid";
import { secondaryButtonClassName } from "@/components/owner/styles";
import { getApiData } from "@/lib/server-api";
import { propertySummarySchema } from "@/lib/properties";

export default async function MyPropertiesPage() {
  const result = await getApiData("/owner/properties", z.array(propertySummarySchema));

  if (result.status !== "ok") {
    return <OwnerDataNotice status={result.status} retryHref="/meus-imoveis" />;
  }

  return (
    <OwnerPage
      title="Meus imóveis"
      actions={
        <>
          <Link href="/meus-imoveis/recebimentos" className={secondaryButtonClassName}>
            Recebimentos
          </Link>
          <Link href="/meus-imoveis/reservas" className={secondaryButtonClassName}>
            Reservas recebidas
          </Link>
        </>
      }
      description="Cadastre o imóvel como anúncio principal e adicione os quartos e suítes reserváveis dentro dele."
    >
      <OwnerPropertiesGrid properties={result.data} />
    </OwnerPage>
  );
}
