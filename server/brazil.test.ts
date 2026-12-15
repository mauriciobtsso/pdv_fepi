import { describe, expect, it } from "vitest";
import { formatCep, formatCnpj, formatPhone, isValidBrazilianPhone, isValidCep, isValidCnpj } from "./brazil";

describe("validações brasileiras", () => {
  it("valida e formata o CNPJ institucional", () => {
    expect(isValidCnpj("09.590.068/0001-42")).toBe(true);
    expect(formatCnpj("09590068000142")).toBe("09.590.068/0001-42");
    expect(isValidCnpj("11.111.111/1111-11")).toBe(false);
  });

  it("valida e formata CEP", () => {
    expect(isValidCep("64001-280")).toBe(true);
    expect(formatCep("64001280")).toBe("64001-280");
    expect(isValidCep("6400-128")).toBe(false);
  });

  it("aceita telefones fixos e celulares com DDD", () => {
    expect(isValidBrazilianPhone("(86) 3221-2500")).toBe(true);
    expect(isValidBrazilianPhone("(86) 99999-0000")).toBe(true);
    expect(formatPhone("8632212500")).toBe("(86) 3221-2500");
    expect(isValidBrazilianPhone("123")).toBe(false);
  });
});
