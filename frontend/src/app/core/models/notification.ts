export interface InventoryNotification {
  id: string;
  title: string;
  createdAt: string;
  type: string;
  reference?: string | null;
}

export function notificationDestination(
  notification: Pick<InventoryNotification, "type" | "reference">,
  canRead: (permission: string) => boolean,
) {
  const id = notification.reference;
  if (!id) return null;
  switch (notification.type) {
    case "TRANSFER":
    case "TRANSFER_DIFFERENCE":
      return canRead("transfers:read") ? {
        path: "/transfers",
        queryParams: { transferId: id },
      } : null;
    case "REPLENISHMENT":
      return canRead("replenishments:read") ? {
        path: "/replenishments",
        queryParams: { replenishmentId: id },
      } : null;
    default:
      return null;
  }
}
