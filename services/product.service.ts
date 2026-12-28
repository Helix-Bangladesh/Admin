import { api } from "@/lib/api";
import type {
  ProductDeleteResponse,
  ProductListFilters,
  ProductMutationPayload,
  ProductUpdatePayload,
  ProductArrivalPayload,
  ProductResponse,
  Product,
  ProductsResponse,
  ProductDuplicateResponse,
} from "@/lib/types/product";

function buildParams(filters: ProductListFilters) {
  const params: Record<string, string> = {
    page: String(filters.page),
    limit: String(filters.limit),
  };

  if (filters.search) params.search = filters.search;
  if (filters.category) params.category = filters.category;
  if (filters.inStock) params.inStock = "true";

  return params;
}

export const productService = {
  async getProducts(filters: ProductListFilters): Promise<ProductsResponse> {
    const response = await api.get<ProductsResponse>("/products", {
      params: buildParams(filters),
    });
    return response.data;
  },

  async getProduct(idOrSlug: string): Promise<Product> {
    const response = await api.get<ProductResponse>(`/products/${idOrSlug}`);
    return response.data.product;
  },

  /** Advisory: exact-normalized and similar products for a title being typed. */
  async checkDuplicateTitle(title: string, excludeId?: string): Promise<ProductDuplicateResponse> {
    const response = await api.post<ProductDuplicateResponse>("/products/duplicate-check", {
      title,
      excludeId: excludeId || undefined,
    });
    return response.data;
  },

  async createProduct(payload: ProductMutationPayload): Promise<Product> {
    const response = await api.post<ProductResponse>("/products", payload);
    return response.data.product;
  },

  async updateProduct(id: string, payload: ProductUpdatePayload): Promise<Product> {
    const response = await api.put<ProductResponse>(`/products/${id}`, payload);
    return response.data.product;
  },

  async markPreOrderArrived(id: string, payload: ProductArrivalPayload): Promise<Product> {
    const response = await api.patch<ProductResponse>(`/products/${id}/pre-order/arrive`, payload);
    return response.data.product;
  },

  async deleteProduct(id: string): Promise<string> {
    const response = await api.delete<ProductDeleteResponse>(`/products/${id}`);
    return response.data.message ?? "Product deleted successfully";
  },
};
