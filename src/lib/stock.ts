export interface StockItem {
  id: string;
  payload: {
    initial_stock?: string | number | boolean | null;
    critical_stock?: string | number | boolean | null;
  };
}
export interface StockMovement {
  payload: {
    item_id?: string | number | boolean | null;
    operation?: string | number | boolean | null;
    quantity?: string | number | boolean | null;
  };
}

export function stockBalance(item: StockItem, movements: StockMovement[]) {
  return movements.reduce(
    (balance, row) => {
      if (row.payload.item_id !== item.id) return balance;
      const quantity = Math.max(0, Number(row.payload.quantity ?? 0));
      return (
        balance +
        (row.payload.operation === "in"
          ? quantity
          : row.payload.operation === "out"
            ? -quantity
            : 0)
      );
    },
    Math.max(0, Number(item.payload.initial_stock ?? 0)),
  );
}

export function isCriticalStock(item: StockItem, movements: StockMovement[]) {
  const critical = Math.max(0, Number(item.payload.critical_stock ?? 0));
  return critical > 0 && stockBalance(item, movements) <= critical;
}
