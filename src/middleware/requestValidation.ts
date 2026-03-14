import { Request, Response, NextFunction } from "express";
import { RawCourse, Courses } from "../models/courses";
import { Buildings } from "../models/buildings";
import { validateBuildingPayload, validateRoomPayload } from "../helpers/resourceValidation";
import {
	validationFailedResponse,
	notFoundResponse,
	MISSING,
	EXPECT_STRING,
	EXPECT_NUMBER,
	EXPECT_INTEGER,
	EXPECT_OBJECT,
	COURSE_OFFERINGS_KIND,
	EXPECT_COURSE_OFFERINGS,
	EXPECT_KIND,
	EXPECT_NON_EMPTY_FILE,
	FACILITIES_KIND,
} from "../helpers/reqResConstsHelpers";
import StatusCodes from "http-status-codes";

const courseModel = new Courses();
const buildingModel = new Buildings();

const courseExists = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
	const id: string = req.params.course;
	const course: RawCourse | null = await courseModel.getCourseById(id);
	if (!course) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("course", id));
		return;
	}
	next();
};

const buildingExists = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
	const id = req.params.building;
	const building = await buildingModel.getBuildingById(id);
	if (!building) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("building", id));
		return;
	}
	next();
};

const validatePaginationParams = (req: Request, res: Response, next: NextFunction): void => {
	const minLimit = 1;
	const maxLimit = 5000;
	const { limit, offset } = req.query;
	const paramsErrors: any = {};
	const isDigitsOnly = /^\d+$/;
	if (limit !== undefined) {
		const limitNum = Number(limit);
		if (
			!isDigitsOnly.test(limit as string) ||
			!Number.isInteger(limitNum) ||
			limitNum < minLimit ||
			limitNum > maxLimit
		) {
			paramsErrors.limit = `${EXPECT_INTEGER} between ${minLimit} and ${maxLimit}`;
		}
	}
	if (offset !== undefined) {
		const offsetNum = Number(offset);
		if (!isDigitsOnly.test(offset as string) || !Number.isInteger(offsetNum) || offsetNum < 0) {
			paramsErrors.offset = `${EXPECT_INTEGER} >= 0`;
		}
	}
	if (Object.keys(paramsErrors).length > 0) {
		res.status(StatusCodes.BAD_REQUEST).json({
			error: "Invalid request parameters",
			params: paramsErrors,
		});
		return;
	}
	next();
};

const validateStringField = (value: any, fieldName: string, fields: any): any => {
	if (value === undefined) {
		fields[fieldName] = MISSING;
	} else if (typeof value !== "string") {
		fields[fieldName] = EXPECT_STRING;
	}
	return fields;
};

const validateCourseBody = (req: Request, res: Response, next: NextFunction): void => {
	let fields: any = {};
	if (!req.body) {
		fields.title = MISSING;
		fields.dept = MISSING;
		fields.code = MISSING;
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}

	const { title, dept, code } = req.body;
	fields = validateStringField(title, "title", fields);
	fields = validateStringField(dept, "dept", fields);
	fields = validateStringField(code, "code", fields);
	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

const validateSectionYear = (year: number, fields: any): any => {
	const lowestYear = 1900;
	const highestYear = 2099;
	if (year === undefined) {
		fields.year = MISSING;
	} else if (typeof year !== "number" || !Number.isInteger(year) || year < lowestYear || year > highestYear) {
		fields.year = `${EXPECT_NUMBER} between ${lowestYear} and ${highestYear}`;
	}
	return fields;
};

const validateSectionAvg = (avg: number, fields: any): any => {
	const lowestAvg = 0;
	const highestAvg = 100;
	if (avg === undefined) {
		fields.avg = MISSING;
	} else if (typeof avg !== "number" || avg < lowestAvg || avg > highestAvg) {
		fields.avg = `${EXPECT_NUMBER} between ${lowestAvg} and ${highestAvg}`;
	}
	return fields;
};

const validateZeroPositiveInt = (value: number, fieldName: string, fields: any): any => {
	if (value === undefined) {
		fields[fieldName] = MISSING;
	} else if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		fields[fieldName] = `${EXPECT_NUMBER} >= 0`;
	}
	return fields;
};

const validateSectionBody = (req: Request, res: Response, next: NextFunction): void => {
	let fields: any = {};
	if (!req.body) {
		fields.instructor = MISSING;
		fields.year = MISSING;
		fields.avg = MISSING;
		fields.pass = MISSING;
		fields.fail = MISSING;
		fields.audit = MISSING;
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}

	const { instructor, year, avg, pass, fail, audit } = req.body;
	if (instructor === undefined) {
		fields.instructor = MISSING;
	} else if (typeof instructor !== "string") {
		fields.instructor = EXPECT_STRING;
	}
	fields = validateSectionYear(year, fields);
	fields = validateSectionAvg(avg, fields);
	fields = validateZeroPositiveInt(pass, "pass", fields);
	fields = validateZeroPositiveInt(fail, "fail", fields);
	fields = validateZeroPositiveInt(audit, "audit", fields);

	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

const validateBuildingBody = (req: Request, res: Response, next: NextFunction): void => {
	const fields = validateBuildingPayload(req.body);
	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

const validateRoomBody = (req: Request, res: Response, next: NextFunction): void => {
	const fields = validateRoomPayload(req.body, req.params.building);
	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

const validateObjectField = (value: any, fieldName: string, fields: any): any => {
	if (value === undefined) {
		fields[fieldName] = MISSING;
	} else if (typeof value !== "object" || value === null || Array.isArray(value)) {
		fields[fieldName] = EXPECT_OBJECT;
	}
	return fields;
};

const validateSearchBody = (req: Request, res: Response, next: NextFunction): void => {
	let fields: any = {};
	if (!req.body) {
		fields.kind = MISSING;
		fields.query = MISSING;
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	const { kind, query } = req.body;
	const isV1 = req.originalUrl.includes("/v1");
	if (kind === undefined) {
		fields.kind = MISSING;
	} else if (isV1) {
		if (typeof kind !== "string" || kind !== COURSE_OFFERINGS_KIND) {
			fields.kind = EXPECT_COURSE_OFFERINGS;
		}
	} else {
		if (typeof kind !== "string" || (kind !== COURSE_OFFERINGS_KIND && kind !== FACILITIES_KIND)) {
			fields.kind = EXPECT_KIND;
		}
	}
	fields = validateObjectField(query, "query", fields);

	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

const validateDatasetUploadBody = (req: Request, res: Response, next: NextFunction): void => {
	const fields: any = {};
	const kind = req.body?.kind;
	const isV1 = req.originalUrl.includes("/v1");
	if (kind === undefined) {
		fields.kind = MISSING;
	} else if (isV1 && (typeof kind !== "string" || kind !== COURSE_OFFERINGS_KIND)) {
		fields.kind = EXPECT_COURSE_OFFERINGS;
	} else if (!isV1 && (typeof kind !== "string" || (kind !== COURSE_OFFERINGS_KIND && kind !== FACILITIES_KIND))) {
		fields.kind = EXPECT_KIND;
	}

	const archiveFile = req.file as Express.Multer.File | undefined;
	if (!archiveFile) {
		fields.archive = MISSING;
	} else if (!archiveFile.buffer || archiveFile.buffer.length === 0) {
		fields.archive = EXPECT_NON_EMPTY_FILE;
	}

	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

export {
	courseExists,
	buildingExists,
	validateCourseBody,
	validateSectionBody,
	validateBuildingBody,
	validateRoomBody,
	validateSearchBody,
	validatePaginationParams,
	validateDatasetUploadBody,
};
