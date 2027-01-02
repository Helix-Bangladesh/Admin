export type CubexoRegistrationStatus =
  | "Active"
  | "Expired"
  | "Pending Verification"
  | "Under Review"
  | "Revoked";

export type CubexoWarrantyDisplayStatus =
  | "Active"
  | "Expired"
  | "Pending Verification"
  | "Under Review"
  | "Revoked"
  | "Not Registered";

export type CubexoSerialStatus = "Available" | "Registered" | "Suspended" | "Invalid";

export type CubexoInvoiceFileMeta = {
  originalName: string;
  mimeType: string;
  size: number;
};

export type CubexoRegistration = {
  id: string;
  registrationReference: string;
  customerName: string;
  phoneNumber: string;
  email: string | null;
  productId: string;
  productName: string;
  productModel: string | null;
  serialNumber: string;
  purchaseDate: string;
  purchaseLocation: string;
  invoiceFileUrl: string | null;
  invoiceAvailable: boolean;
  invoiceFileMeta: CubexoInvoiceFileMeta | null;
  warrantyStartDate: string;
  warrantyExpirationDate: string;
  warrantyDurationMonths: number;
  registrationStatus: CubexoRegistrationStatus;
  warrantyStatus: CubexoWarrantyDisplayStatus;
  statusReason: string | null;
  statusUpdatedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CubexoOverview = {
  totalRegistrations: number;
  activeWarranties: number;
  expiredWarranties: number;
  pendingRegistrations: number;
  totalRegisteredProducts: number;
  activeProducts: number;
  availableSerials: number;
  recentRegistrations: CubexoRegistration[];
};

export type CubexoProduct = {
  id: string;
  productName: string;
  productModel: string | null;
  productCategory: string;
  warrantyDurationMonths: number;
  serialNumberPrefix: string | null;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type CubexoSerial = {
  id: string;
  serialNumber: string;
  productId: string;
  productName: string;
  productModel: string | null;
  status: CubexoSerialStatus;
  createdAt: string | null;
  updatedAt: string | null;
};

export type CubexoPaginated<T> = {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
  limit?: number;
};

export type CubexoRegistrationFilters = {
  search?: string;
  productId?: string;
  status?: CubexoRegistrationStatus | "all";
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
};

export type CubexoRegistrationUpdate = {
  customerName?: string;
  phoneNumber?: string;
  email?: string;
  purchaseDate?: string;
  purchaseLocation?: string;
  productModel?: string;
};

export type CubexoProductInput = {
  productName: string;
  productModel?: string;
  productCategory: string;
  warrantyDurationMonths: number;
  serialNumberPrefix?: string;
  isActive?: boolean;
};

export type CubexoSerialImportResult = {
  totalRows: number;
  inserted: number;
  existingDuplicates: number;
  duplicatesInFile: number;
  invalidRows: number;
  prefixMismatches: number;
};
