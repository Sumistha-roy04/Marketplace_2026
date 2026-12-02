// Product filtering and sorting options used across listing pages.

export const PRODUCT_CATEGORIES = ["All", "Electronics", "Vehicles", "Furniture", "Fashion", "Books", "Hobbies"];

export const BEST_DEALS_SORT_OPTIONS = [
  { label: "Best Match", value: "default" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Newest First", value: "newest" },
];

export const CATEGORY_PAGE_SORT_OPTIONS = [
  { label: "Newest First", value: "newest" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
];

export const CONDITION_OPTIONS = ["New", "Like New", "Good", "Fair"];
