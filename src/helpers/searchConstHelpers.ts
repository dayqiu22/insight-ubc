export const COURSE_FIELDS = ["title", "dept", "code"];
export const SECTION_FIELDS = ["avg", "pass", "fail", "audit", "year", "instructor"];
export const MFIELDS = ["avg", "pass", "fail", "audit", "year"];
export const SFIELDS = ["title", "dept", "code", "instructor"];
export const MAX_RESULT_LIMIT = 5000;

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
	OPTIONS: {
		COLUMNS: string[];
		ORDER?: string;
	};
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
}
