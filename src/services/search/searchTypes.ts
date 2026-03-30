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
