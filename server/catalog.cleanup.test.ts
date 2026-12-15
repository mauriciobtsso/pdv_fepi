import { describe, expect, it } from "vitest";
import { deleteHomologationProduct } from "./catalog";

describe("limpeza controlada do catálogo", () => {
  it("recusa qualquer ID diferente do produto de homologação", async () => {
    await expect(deleteHomologationProduct(1, 1)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(deleteHomologationProduct(30000, 1)).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
