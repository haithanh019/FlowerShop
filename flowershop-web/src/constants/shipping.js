// The highest delivery fee, then the lower fees by the value of the products before a discount. For display only: the Backend sets the fee, and a test compares these numbers with
// Shipping in its appsettings.json.
export const MAX_SHIPPING_FEE = 30_000;
export const REDUCED_SHIPPING_FROM = 500_000;
export const REDUCED_SHIPPING_FEE = 15_000;
export const FREE_SHIPPING_FROM = 1_000_000;

// The only province the shop delivers to, as the address lists name it. It has been a part of the
// new Quảng Trị since 2025, but the lists keep the provinces from before the merger.
export const DELIVERY_PROVINCE = "Tỉnh Quảng Bình";
export const DELIVERY_AREA = "tỉnh Quảng Bình cũ";
