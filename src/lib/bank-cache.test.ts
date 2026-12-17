import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { buildInternalTransferMovements, clearBankQueryData } from "./bank";

describe("clearBankQueryData", () => {
  it("removes only the requested owner's decrypted cash and internal-account cache", () => {
    const client = new QueryClient();
    client.setQueryData(["bank-accounts", "owner-a"], [{ id: "account-a" }]);
    client.setQueryData(["bank-accounts", "owner-a", true], [{ id: "internal-a" }]);
    client.setQueryData(["bank-movements", "owner-a", "internal-a", true], [{ id: "movement-a", counterparty: "Sensitive" }]);
    client.setQueryData(["bank-movements", "owner-a", "internal-b", true], [{ id: "movement-b" }]);
    client.setQueryData(["bank-movements", "owner-b", "account-b"], [{ id: "movement-b" }]);

    clearBankQueryData(client, "owner-a");

    expect(client.getQueryData(["bank-accounts", "owner-a"])).toBeUndefined();
    expect(client.getQueryData(["bank-accounts", "owner-a", true])).toBeUndefined();
    expect(client.getQueryData(["bank-movements", "owner-a", "internal-a", true])).toBeUndefined();
    expect(client.getQueryData(["bank-movements", "owner-a", "internal-b", true])).toBeUndefined();
    expect(client.getQueryData(["bank-movements", "owner-b", "account-b"])).toEqual([{ id: "movement-b" }]);
    client.clear();
  });
});

describe("internal cash transfers", () => {
  it("writes one linked debit and credit for two local accounts", () => {
    const rows = buildInternalTransferMovements("owner-a", { id: "cash", account_name: "Nakit kasa" }, { id: "reserve", account_name: "Yedek" }, 125, "2026-12-16", "Malzeme", "transfer-1", "2026-12-16T12:00:00.000Z");
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => [row.account_id, row.direction, row.amount])).toEqual([["cash", "outgoing", 125], ["reserve", "incoming", 125]]);
    expect(rows[0]?.source_record_key).toBe("transfer-1");
    expect(rows[1]?.source_record_key).toBe("transfer-1");
  });

  it("rejects transfers between the same account", () => {
    expect(() => buildInternalTransferMovements("owner-a", { id: "cash", account_name: "Nakit kasa" }, { id: "cash", account_name: "Nakit kasa" }, 1, "2026-12-16", "")).toThrow("Farklı iki iç hesap seçin.");
  });
});
