/** Homepage "Just dropped" product picks, managed from the admin's Just Dropped page. */
export type JustDroppedSettings = {
    singletonKey: "just_dropped";
    /** Display order; empty means the storefront shows the newest products. */
    productIds: string[];
};
