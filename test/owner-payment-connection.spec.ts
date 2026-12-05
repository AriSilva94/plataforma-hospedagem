import { expect, test } from "@playwright/test";
import { getMercadoPagoAuthorizationUrl } from "@/lib/owner-payment-connection";

test.describe("redirecionamento de conexão Mercado Pago", () => {
  for (const host of ["auth.mercadopago.com.br", "auth.mercadopago.com"]) {
    test(`aceita autorização HTTPS de ${host}`, () => {
      const authorizationUrl = `https://${host}/authorization?client_id=123&state=opaque-state`;
      expect(getMercadoPagoAuthorizationUrl({ authorizationUrl })).toBe(authorizationUrl);
    });
  }

  for (const authorizationUrl of [
    "javascript:alert(1)",
    "http://auth.mercadopago.com.br/authorization",
    "https://auth.mercadopago.com.br.evil.example/authorization",
    "https://auth.mercadopago.com.br@evil.example/authorization",
    "https://username:password@auth.mercadopago.com.br/authorization",
    "https://auth.mercadopago.com.br:8443/authorization",
    "//auth.mercadopago.com.br/authorization",
  ]) {
    test(`recusa destino inseguro ${authorizationUrl}`, () => {
      expect(() => getMercadoPagoAuthorizationUrl({ authorizationUrl })).toThrow("Não foi possível iniciar a conexão com o Mercado Pago. Tente novamente.");
    });
  }

  test("recusa resposta ausente ou malformada sem divulgar o conteúdo", () => {
    for (const body of [null, {}, { authorizationUrl: 123 }, { accessToken: "sensitive-token" }]) {
      expect(() => getMercadoPagoAuthorizationUrl(body)).toThrow("Não foi possível iniciar a conexão com o Mercado Pago. Tente novamente.");
    }
  });
});
