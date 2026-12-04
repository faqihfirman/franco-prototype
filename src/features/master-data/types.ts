export type SiteType = "DEPOT" | "TERMINAL" | "AIRPORT_DEPOT";
export type ProductCategory = "BBM" | "AVTUR" | "PELUMAS";

export type RegionRow = { id: string; name: string };
export type ClientRow = { id: string; name: string };
export type ClientBranchRow = {
  id: string; clientId: string; clientName: string; regionId: string; regionName: string;
  name: string; businessModel: string | null; address: string | null; email: string | null;
  phone: string | null; latitude: number | null; longitude: number | null;
};
export type SiteRow = {
  id: string; regionId: string; regionName: string; code: string; name: string;
  siteType: SiteType; address: string | null; latitude: number | null; longitude: number | null;
};
export type SkuRow = { id: string; code: string; name: string; category: ProductCategory; unit: string };
export type SkuWithPrice = SkuRow & { currentPrice: number | null };
export type PriceRow = {
  id: string; skuId: string; skuCode: string; skuName: string; price: number;
  validFrom: string; validUntil: string | null;
};
export type OatPriceRow = {
  id: string; siteId: string; siteName: string; skuId: string; skuName: string;
  transporterId: string; transporterName: string; price: number; validFrom: string; validUntil: string | null;
};
export type TransporterRow = {
  id: string; name: string; address: string | null; email: string | null; phone: string | null;
};
export type VehicleRow = {
  id: string; transporterId: string; transporterName: string; plateNumber: string;
  vehicleType: string | null; capacityLiter: number | null;
};
export type DriverRow = {
  id: string; transporterId: string; transporterName: string; userId: string | null;
  name: string; phone: string | null;
};
export type UserRow = {
  id: string; name: string; username: string; roleCode: string; roleName: string;
  clientId: string | null; siteId: string | null; transporterId: string | null; isActive: boolean;
};

// Input (id kosong berarti buat baru, terisi berarti ubah)
export type SkuInput = { id?: string; code: string; name: string; category: ProductCategory; unit: string };
export type PriceInput = { id?: string; skuId: string; price: number; validFrom: string; validUntil?: string | null };
export type OatPriceInput = {
  id?: string; siteId: string; skuId: string; transporterId: string; price: number;
  validFrom: string; validUntil?: string | null;
};
export type SiteInput = {
  id?: string; regionId: string; code: string; name: string; siteType: SiteType;
  address?: string | null; latitude?: number | null; longitude?: number | null;
};
export type RegionInput = { id?: string; name: string };
export type ClientInput = { id?: string; name: string };
export type ClientBranchInput = {
  id?: string; clientId: string; regionId: string; name: string; businessModel?: string | null;
  address?: string | null; email?: string | null; phone?: string | null;
  latitude?: number | null; longitude?: number | null;
};
export type TransporterInput = {
  id?: string; name: string; address?: string | null; email?: string | null; phone?: string | null;
};
export type VehicleInput = {
  id?: string; transporterId: string; plateNumber: string; vehicleType?: string | null; capacityLiter?: number | null;
};
export type DriverInput = {
  id?: string; transporterId: string; userId?: string | null; name: string; phone?: string | null;
};
export type UserInput = {
  id?: string; name: string; username: string; roleCode: string; password?: string;
  clientId?: string | null; siteId?: string | null; transporterId?: string | null; isActive?: boolean;
};
