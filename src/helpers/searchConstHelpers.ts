export const COURSE_FIELDS = ["title", "dept", "code"];
export const SECTION_FIELDS = ["avg", "pass", "fail", "audit", "year", "instructor"];
export const BUILDING_FIELDS = ["name", "address", "lat", "lon"];
export const ROOM_FIELDS = ["building", "number", "type", "furniture", "href", "seats"];
export const CO_MFIELDS = ["avg", "pass", "fail", "audit", "year"];
export const CO_SFIELDS = ["title", "dept", "code", "instructor"];
export const FA_MFIELDS = ["lat", "lon", "seats"];
export const FA_SFIELDS = ["name", "address", "building", "number", "type", "furniture", "href"];
export const ALL_MFIELDS = [...CO_MFIELDS, ...FA_MFIELDS];
export const MAX_RESULT_LIMIT = 5000;

export type SupportedKinds = CourseSection | Facilities;

export enum FilterType {
	AND = "AND",
	OR = "OR",
	NOT = "NOT",
	LT = "LT",
	GT = "GT",
	EQ = "EQ",
	IS = "IS",
}

export type MComparator = "LT" | "GT" | "EQ";

export interface Query {
	WHERE: any;
	OPTIONS: Options;
	TRANSFORMATIONS?: Transformations;
}

export interface Options {
	COLUMNS: string[];
	ORDER?: Order;
}

export type Order = Sort | string;

export interface Transformations {
	GROUP: string[];
	APPLY: ApplyRule[];
}

export interface ApplyRule {
	[applykey: string]: Record<ApplyToken, string>;
}

export enum ApplyToken {
	MAX = "MAX",
	MIN = "MIN",
	AVG = "AVG",
	COUNT = "COUNT",
	SUM = "SUM",
}

export enum SortDirection {
	UP = "UP",
	DOWN = "DOWN",
}

export interface Sort {
	dir: SortDirection;
	keys: string[];
}

export interface CourseSection {
	id: string;
	title: string;
	dept: string;
	code: string;
	instructor?: string;
	year?: Number;
	avg?: Number;
	pass?: Number;
	fail?: Number;
	audit?: Number;
}

export interface Facilities {
	id: string;
	name: string;
	address: string;
	lat: number;
	lon: number;
	number?: string;
	type?: string;
	furniture?: string;
	href?: string;
	seats?: number;
}

export enum QueryError {
	MISSING_WHERE = "Missing WHERE",
	MISSING_OPTIONS = "Missing OPTIONS",
	MISSING_COLUMNS = "Missing COLUMNS",
	UNKNOWN_KEY_IN_COLUMNS = "Unknown key in COLUMNS",
	ORDER_KEY_NOT_IN_COLUMNS = "ORDER must be a key in COLUMNS",
	INVALID_WHERE_FORMAT = "WHERE must be an object with at most one FILTER",
	INVALID_OPTIONS_FORMAT = "OPTIONS must be an object with COLUMNS and optional ORDER",
	INVALID_AND_ARRAY = "AND must be a non-empty array of FILTER objects",
	INVALID_OR_ARRAY = "OR must be a non-empty array of FILTER objects",
	INVALID_NOT_FORMAT = "NOT must be a FILTER object",
	INVALID_LT_FORMAT = "LT must be an object with one mfield of type number",
	INVALID_GT_FORMAT = "GT must be an object with one mfield of type number",
	INVALID_EQ_FORMAT = "EQ must be an object with one mfield of type number",
	INVALID_IS_FORMAT = "IS must be an object with one sfield of type string",
	INVALID_ASTERISK_PLACEMENT = "IS asterisks can only be first or last character",
	ALL_ORDER_KEYS_IN_COLUMNS = "All ORDER keys must be in COLUMNS",
	INVALID_SORT_DIRECTION = "Invalid sort direction (must be UP or DOWN)",
	CANNOT_MIX_FIELDS = "Cannot mix course_offerings and facilities fields in one query",
	MISSING_GROUP_IN_TRANSFORMATIONS = "Missing GROUP in TRANSFORMATIONS",
	MISSING_APPLY_IN_TRANSFORMATIONS = "Missing APPLY in TRANSFORMATIONS",
	INVALID_GROUP_ARRAY = "GROUP must be a non-empty array",
	INVALID_APPLY_ARRAY = "APPLY must be an array",
	COLUMNS_NOT_IN_GROUP_OR_APPLY = "When TRANSFORMATIONS is present, all COLUMNS must be in GROUP or APPLY",
	INVALID_APPLYTOKEN = "Invalid APPLYTOKEN (must be MAX, MIN, AVG, COUNT, or SUM)",
	INVALID_APPLY_TARGET = "MAX/MIN/AVG/SUM can only be applied to mfields",
	INVALID_APPLY_RULE = "APPLYRULE must apply aggregation to a valid KEY",
	DUPLICATE_APPLYKEY = "Duplicate applykey in APPLY",
	INVALID_APPLYKEY = "applykey cannot be empty or contain underscore",
}
