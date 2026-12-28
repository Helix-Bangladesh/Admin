import { api } from "@/lib/api";

export type DealerEnquiryStatus = "new" | "contacted" | "closed";

export type DealerEnquiry = {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  email?: string;
  district: string;
  businessType: string;
  message?: string;
  status: DealerEnquiryStatus;
  createdAt: string;
};

export type DealerEnquiryPage = {
  items: DealerEnquiry[];
  total: number;
  page: number;
  totalPages: number;
};

export const dealerEnquiryService = {
  async list(status: DealerEnquiryStatus | "all", page: number): Promise<DealerEnquiryPage> {
    const response = await api.get<DealerEnquiryPage>("/admin/dealer-enquiries", {
      params: { page, limit: 20, ...(status === "all" ? {} : { status }) },
    });
    return response.data;
  },

  async updateStatus(id: string, status: DealerEnquiryStatus): Promise<void> {
    await api.patch(`/admin/dealer-enquiries/${id}/status`, { status });
  },
};
