import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { invalidQueryResponse, tooLongResponse } from "../helpers/reqResConstsHelpers";
import {
	Query,
	CourseSection,
	COURSE_FIELDS,
	SECTION_FIELDS,
	QueryError,
	MAX_RESULT_LIMIT,
} from "../helpers/searchConstHelpers";
import { 
	filterCourseSections, 
	projectCourseSections,
	orderCourseSections,
} from "../services/search/evaluateQuery";

const postSearch = async (req: Request, res: Response): Promise<void> => {
	const query: Query = req.body.query;
	const validationError = validateQuery(query);
	if (validationError) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(validationError));
		return;
	}

	const where = query.WHERE;
	let result: CourseSection[] = [];
	try {
		result = await filterCourseSections(where);
	} catch (error: any) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
		return;
	}

	const columns = query.OPTIONS.COLUMNS;
	const projectedRes = projectCourseSections(result, columns);

	const order = query.OPTIONS.ORDER;
	let finalRes: any[] = projectedRes;
	if (order) {
		finalRes = orderCourseSections(finalRes, order);
	}

	if (finalRes.length > MAX_RESULT_LIMIT) {
		res.status(StatusCodes.REQUEST_TOO_LONG).json(tooLongResponse(MAX_RESULT_LIMIT));
		return;
	}
	res.status(StatusCodes.OK).json(finalRes);
};

const validateQuery = (query: Query): string | undefined => {
	const where = query.WHERE;
	if (!where) {
		return QueryError.MISSING_WHERE;
	} else if (Object.keys(where).length > 1 || typeof where !== "object" || Array.isArray(where)) {
		return QueryError.INVALID_WHERE_FORMAT;
	}
	const options = query.OPTIONS;
	if (!options) {
		return QueryError.MISSING_OPTIONS;
	} else if (Object.keys(options).length === 0 || typeof options !== "object" || Array.isArray(options)) {
		return QueryError.INVALID_OPTIONS_FORMAT;
	}
	const columns = options.COLUMNS;
	if (!columns || !Array.isArray(columns) || columns.length === 0) {
		return QueryError.MISSING_COLUMNS;
	} else if (!columns.every((col) => COURSE_FIELDS.includes(col) || SECTION_FIELDS.includes(col))) {
		return QueryError.UNKNOWN_KEY_IN_COLUMNS;
	}
	const order = options.ORDER;
	if (order) {
		if (!columns.includes(order)) {
			return QueryError.ORDER_KEY_NOT_IN_COLUMNS;
		}
	}
};

export { postSearch };
