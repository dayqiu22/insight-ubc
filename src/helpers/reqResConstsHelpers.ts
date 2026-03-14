export const API_V1_BASE_URL = "/api/v1";
export const API_V2_BASE_URL = "/api/v2";
export const COURSES_PREFIX = "courses";
export const SECTIONS_PREFIX = "sections";
export const DATASETS_PREFIX = "datasets";
export const BUILDINGS_PREFIX = "buildings";
export const ROOMS_PREFIX = "rooms";
export const COURSE_OFFERINGS_KIND = "course_offerings";
export const FACILITIES_KIND = "facilities";
export const DATASET_ACCEPTED_MESSAGE = "Dataset accepted for processing";
export const DATASET_PROCESSING_MESSAGE = "Processing in progress";
export const DATASET_COMPLETE_MESSAGE = "Dataset processing complete";
export const DATASET_INVALID_ZIP_MESSAGE = "Data is not in a valid zip format";
export const DATASET_MISSING_COURSES_ROOT_MESSAGE = "Missing root courses directory";
export const DATASET_MISSING_INDEX_MESSAGE = "Missing index.htm file";
export const DATASET_INDEX_PARSE_ERROR_MESSAGE = "index.htm could not be parsed";
export const DATASET_MISSING_BUILDING_TABLE_MESSAGE = "No building table found in index.htm";

export const MISSING = "required but missing";
export const EXPECT_STRING = "expected a string";
export const EXPECT_NUMBER = "expected a number";
export const EXPECT_INTEGER = "expected an integer";
export const EXPECT_OBJECT = "expected an object";
export const EXPECT_COURSE_OFFERINGS = "expected to be course_offerings";
export const EXPECT_KIND = "expected to be course_offerings or facilities";
export const EXPECT_NON_EMPTY_FILE = "expected non-empty file";
export const MUST_MATCH_PARENT_BUILDING_IN_PATH = "must match parent building in path";

export const DEFAULT_LIMIT = 100;
export const DEFAULT_OFFSET = 0;

export const validationFailedResponse = (fields: any): { error: string; fields: any } => {
	return {
		error: "Validation failed",
		fields,
	};
};

export const notFoundResponse = (entity: string, id: string): { error: string; message: string } => {
	return {
		error: "Not found",
		message: `no ${entity} with id '${id}'`,
	};
};

export const invalidQueryResponse = (message: string): { error: string; message: string } => {
	return {
		error: "Invalid query",
		message,
	};
};

export const tooLongResponse = (limit: number): { error: string; message: string; limit: number } => {
	return {
		error: "Too many results",
		message: `Query would return more than ${limit} results`,
		limit,
	};
};

export const datasetAcceptedResponse = (
	id: string,
	kind: string
): { id: string; status: string; kind: string; message: string } => {
	return {
		id,
		status: "processing",
		kind,
		message: DATASET_ACCEPTED_MESSAGE,
	};
};
