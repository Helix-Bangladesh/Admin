import { api } from "@/lib/api";
import type {
  CubexoOverview,
  CubexoPaginated,
  CubexoProduct,
  CubexoProductInput,
  CubexoRegistration,
  CubexoRegistrationFilters,
  CubexoRegistrationStatus,
  CubexoRegistrationUpdate,
  CubexoSerial,
  CubexoSerialImportResult,
  CubexoSerialStatus,
} from "@/lib/types/cubexo-warranty";

const BASE = "/admin/cubexo-warranty";

const cleanParams = (params: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  );

const filenameFromDisposition = (header: unknown): string | null => {
  if (typeof header !== "string") return null;
  const match = /filename="?([^";]+)"?/i.exec(header);
  return match?.[1] ?? null;
};

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const cubexoWarrantyService = {
  async overview(): Promise<CubexoOverview> {
    const { data } = await api.get<{ success: boolean; overview: CubexoOverview }>(`${BASE}/overview`);
    return data.overview;
  },

  async listRegistrations(filters: CubexoRegistrationFilters): Promise<CubexoPaginated<CubexoRegistration>> {
    const { data } = await api.get<{ success: boolean } & CubexoPaginated<CubexoRegistration>>(
      `${BASE}/registrations`,
      { params: cleanParams(filters) },
    );
    return data;
  },

  async getRegistration(id: string): Promise<CubexoRegistration> {
    const { data } = await api.get<{ success: boolean; registration: CubexoRegistration }>(
      `${BASE}/registrations/${id}`,
    );
    return data.registration;
  },

  async updateRegistration(id: string, payload: CubexoRegistrationUpdate): Promise<CubexoRegistration> {
    const { data } = await api.patch<{ success: boolean; registration: CubexoRegistration }>(
      `${BASE}/registrations/${id}`,
      payload,
    );
    return data.registration;
  },

  async updateRegistrationStatus(
    id: string,
    registrationStatus: CubexoRegistrationStatus,
    reason?: string,
  ): Promise<CubexoRegistration> {
    const { data } = await api.patch<{ success: boolean; registration: CubexoRegistration }>(
      `${BASE}/registrations/${id}/status`,
      cleanParams({ registrationStatus, reason }),
    );
    return data.registration;
  },

  async downloadInvoice(id: string): Promise<void> {
    const response = await api.get<Blob>(`${BASE}/registrations/${id}/invoice`, {
      responseType: "blob",
      timeout: 30000,
    });
    const filename = filenameFromDisposition(response.headers["content-disposition"]) ?? `receipt-${id}`;
    saveBlob(response.data, filename);
  },

  async exportRegistrations(filters: Omit<CubexoRegistrationFilters, "page" | "limit">): Promise<void> {
    const response = await api.get<Blob>(`${BASE}/registrations/export`, {
      params: cleanParams(filters),
      responseType: "blob",
      timeout: 60000,
    });
    const fallback = `cubexo-warranty-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    saveBlob(response.data, filenameFromDisposition(response.headers["content-disposition"]) ?? fallback);
  },

  async listProducts(params: {
    search?: string;
    status?: "all" | "active" | "inactive";
    page?: number;
    limit?: number;
  }): Promise<CubexoPaginated<CubexoProduct>> {
    const { data } = await api.get<{ success: boolean } & CubexoPaginated<CubexoProduct>>(
      `${BASE}/products`,
      { params: cleanParams(params) },
    );
    return data;
  },

  async createProduct(payload: CubexoProductInput): Promise<CubexoProduct> {
    const { data } = await api.post<{ success: boolean; product: CubexoProduct }>(`${BASE}/products`, payload);
    return data.product;
  },

  async updateProduct(id: string, payload: Partial<CubexoProductInput>): Promise<CubexoProduct> {
    const { data } = await api.patch<{ success: boolean; product: CubexoProduct }>(
      `${BASE}/products/${id}`,
      payload,
    );
    return data.product;
  },

  async listSerials(params: {
    search?: string;
    productId?: string;
    status?: "all" | CubexoSerialStatus;
    page?: number;
    limit?: number;
  }): Promise<CubexoPaginated<CubexoSerial>> {
    const { data } = await api.get<{ success: boolean } & CubexoPaginated<CubexoSerial>>(
      `${BASE}/serials`,
      { params: cleanParams(params) },
    );
    return data;
  },

  async createSerial(payload: { productId: string; serialNumber: string }): Promise<CubexoSerial> {
    const { data } = await api.post<{ success: boolean; serial: CubexoSerial }>(`${BASE}/serials`, payload);
    return data.serial;
  },

  async updateSerialStatus(id: string, status: Exclude<CubexoSerialStatus, "Registered">): Promise<CubexoSerial> {
    const { data } = await api.patch<{ success: boolean; serial: CubexoSerial }>(
      `${BASE}/serials/${id}/status`,
      { status },
    );
    return data.serial;
  },

  async importSerials(productId: string, csv: string): Promise<CubexoSerialImportResult> {
    const { data } = await api.post<{ success: boolean; result: CubexoSerialImportResult }>(
      `${BASE}/serials/import`,
      { productId, csv },
      { timeout: 60000 },
    );
    return data.result;
  },
};
