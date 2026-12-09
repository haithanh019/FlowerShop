import { buildQuery } from "../api/request-path";
import { ODATA_LIMITS, ODATA_SCHEMAS } from "./odata-schema";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DECIMAL = /^-?(?:0|[1-9]\d{0,28})(?:\.\d{1,28})?$/;
const UTC_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const EQUALITY = ["eq", "ne"];
const ORDERED = [...EQUALITY, "gt", "ge", "lt", "le"];
const STRING_FUNCTIONS = ["contains", "startswith", "endswith"];

function invalid(reason) {
  throw new TypeError(`Invalid OData query: ${reason}`);
}

function record(value, keys) {
  if (
    !value ||
    typeof value !== "object" ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Object.keys(value).some((key) => !keys.includes(key))
  ) {
    invalid("unsupported options");
  }
}

function integer(value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) invalid("integer out of range");
  return value;
}

function fieldType(schema, field) {
  if (typeof field !== "string" || !Object.hasOwn(schema.fields, field)) invalid("unknown field");
  return schema.fields[field];
}

function stringLiteral(value) {
  if (
    typeof value !== "string" ||
    value.length > ODATA_LIMITS.maxStringLength ||
    [...value].some((char) => {
      const code = char.codePointAt(0);
      return code < 32 || code === 127 || (code >= 0xd800 && code <= 0xdfff);
    })
  ) {
    invalid("invalid string value");
  }
  return `'${value.replaceAll("'", "''")}'`;
}

function decimalLiteral(value) {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) {
      invalid("invalid decimal value");
    }
    value = String(value);
  }
  if (
    typeof value !== "string" ||
    !DECIMAL.test(value) ||
    value !== value.trim() ||
    value.replace(/[-.]/g, "").length > 29
  ) {
    invalid("invalid decimal value");
  }
  return value;
}

function dateLiteral(value) {
  if (typeof value !== "string" || !UTC_DATE.test(value) || value.startsWith("0000-")) {
    invalid("expected UTC date-time");
  }
  const date = new Date(value);
  const canonical = value.length === 20 ? value.replace("Z", ".000Z") : value;
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== canonical) {
    invalid("invalid date-time");
  }
  return value;
}

function literal(type, value) {
  switch (type) {
    case "string":
      return stringLiteral(value);
    case "guid":
      if (typeof value !== "string" || value.length !== 36 || !GUID.test(value))
        invalid("invalid GUID");
      return value;
    case "boolean":
      if (typeof value !== "boolean") invalid("expected boolean");
      return String(value);
    case "int":
      return String(integer(value, -2147483648, 2147483647));
    case "decimal":
      return decimalLiteral(value);
    case "date":
      return dateLiteral(value);
    default:
      return invalid("unsupported type");
  }
}

function filterExpression(schema, filter) {
  record(filter, ["field", "operator", "value"]);
  const { field, operator, value } = filter;
  const declared = fieldType(schema, field);
  const type = declared.replace(/\?$/, "");

  if (value === null) {
    if (!declared.endsWith("?") || !EQUALITY.includes(operator)) invalid("invalid null comparison");
    return `${field} ${operator} null`;
  }
  if (type === "string" && STRING_FUNCTIONS.includes(operator)) {
    return `${operator}(${field},${stringLiteral(value)})`;
  }
  const allowed = ["decimal", "int", "date"].includes(type) ? ORDERED : EQUALITY;
  if (!allowed.includes(operator)) invalid("unsupported operator for field");
  return `${field} ${operator} ${literal(type, value)}`;
}

function orderByExpression(schema, orderBy) {
  if (!Array.isArray(orderBy) || orderBy.length > ODATA_LIMITS.maxOrderBy)
    invalid("invalid sort count");
  const seen = new Set();
  const parts = [];
  for (const entry of orderBy) {
    record(entry, ["field", "direction"]);
    const { field, direction = "asc" } = entry;
    if (
      !schema.sortable.includes(field) ||
      seen.has(field) ||
      !["asc", "desc"].includes(direction)
    ) {
      invalid("invalid sort field or direction");
    }
    seen.add(field);
    parts.push(`${field} ${direction}`);
  }
  return parts.join(",");
}

// One flat group of AND or OR predicates. No raw expressions from callers.
export function buildODataQuery(key, options = {}) {
  if (typeof key !== "string" || !Object.hasOwn(ODATA_SCHEMAS, key))
    invalid("unsupported entity set");
  record(options, ["filters", "join", "orderBy", "select", "top", "skip", "count"]);
  const schema = ODATA_SCHEMAS[key];
  const { filters = [], join = "and", orderBy = [], select, top, skip, count } = options;
  if (
    !Array.isArray(filters) ||
    filters.length > ODATA_LIMITS.maxFilters ||
    !["and", "or"].includes(join)
  ) {
    invalid("invalid filter group");
  }

  const query = {};
  const predicates = [];
  for (const filter of filters) predicates.push(filterExpression(schema, filter));
  if (predicates.length) query.$filter = predicates.join(` ${join} `);
  const ordering = orderByExpression(schema, orderBy);
  if (ordering) query.$orderby = ordering;
  if (select !== undefined) {
    if (!Array.isArray(select) || !select.length || new Set(select).size !== select.length) {
      invalid("invalid selected fields");
    }
    for (const field of select) fieldType(schema, field);
    query.$select = select.join(",");
  }
  if (top !== undefined) query.$top = integer(top, 0, ODATA_LIMITS.maxTop);
  if (skip !== undefined) query.$skip = integer(skip, 0, ODATA_LIMITS.maxSkip);
  if (count !== undefined) {
    if (typeof count !== "boolean") invalid("expected boolean count");
    query.$count = count;
  }
  // Reuse the transport's query whitelist and encoded-length guard. Return raw values.
  buildQuery(key, query);
  return Object.freeze(query);
}

// Page numbers are 1-based; cap UI page size to avoid server-driven partial pages.
export function buildODataPageQuery(key, input = {}) {
  record(input, ["page", "pageSize", "filters", "join", "orderBy", "select", "count"]);
  const { page = 1, pageSize = ODATA_LIMITS.serverPageSize, ...options } = input;
  integer(page, 1, Number.MAX_SAFE_INTEGER);
  integer(pageSize, 1, ODATA_LIMITS.serverPageSize);
  const skip = integer((page - 1) * pageSize, 0, ODATA_LIMITS.maxSkip);
  return buildODataQuery(key, { count: true, ...options, top: pageSize, skip });
}
