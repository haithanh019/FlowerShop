export const ODATA_LIMITS = Object.freeze({
  serverPageSize: 20,
  maxTop: 100,
  maxSkip: 10000,
  maxFilterNodes: 30,
  maxOrderBy: 2,
  maxFilters: 5, // Conservative FE subset, not an EDM node counter.
  maxStringLength: 250,
});

const commonFields = {
  Id: "guid",
  Name: "string",
  Slug: "string",
  Description: "string?",
  CreatedAt: "date",
};

function schema(fields, sortable) {
  return Object.freeze({ fields: Object.freeze(fields), sortable: Object.freeze(sortable) });
}

export const ODATA_SCHEMAS = Object.freeze({
  "products.list": schema(
    {
      ...commonFields,
      Price: "decimal",
      CategoryId: "guid",
      IsInStock: "boolean",
      AverageRating: "decimal?",
      ReviewCount: "int",
    },
    ["Id", "Name", "Slug", "Price", "CreatedAt", "CategoryId", "AverageRating", "ReviewCount"],
  ),
  "categories.list": schema({ ...commonFields, UpdatedAt: "date?" }, [
    "Id",
    "Name",
    "Slug",
    "CreatedAt",
  ]),
  "adminProducts.list": schema(
    {
      ...commonFields,
      Price: "decimal",
      StockQuantity: "int",
      IsActive: "boolean",
      CategoryId: "guid",
      UpdatedAt: "date?",
    },
    [
      "Id",
      "Name",
      "Slug",
      "Price",
      "StockQuantity",
      "IsActive",
      "CategoryId",
      "CreatedAt",
      "UpdatedAt",
    ],
  ),
});
