import { api } from "@/lib/api";

export type WarrantyStatus = "new" | "verified" | "rejected";

export type WarrantyRegistration = {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  product: string;
  modelNumber?: string;
  purchaseDate: string;
  place: string;
  recommendScore?: number;
  marketingConsent?: boolean;
  status: WarrantyStatus;
  createdAt: string;
};

export type WarrantyRegistrationPage = {
  items: WarrantyRegistration[];
  total: number;
  page: number;
  totalPages: number;
};

export const warrantyRegistrationService = {
  async list(status: WarrantyStatus | "all", page: number): Promise<WarrantyRegistrationPage> {
    const response = await api.get<WarrantyRegistrationPage>("/admin/warranty-registrations", {
      params: { page, limit: 20, ...(status === "all" ? {} : { status }) },
    });
    return response.data;
  },

  async updateStatus(id: string, status: WarrantyStatus): Promise<void> {
    await api.patch(`/admin/warranty-registrations/${id}/status`, { status });
  },
};
