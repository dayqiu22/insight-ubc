import { Request, Response, NextFunction } from "express";
import { Organization, Organizations } from "../models/organizations";
import { Course, Courses } from "../models/courses";
import {
	validationFailedResponse,
	notFoundResponse,
	MISSING,
	EXPECT_STRING,
	EXPECT_NUMBER,
} from "../helpers/constantsAndHelpers";
import StatusCodes from "http-status-codes";

const orgModel = new Organizations();
const courseModel = new Courses();

const organizationExists = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
	const orgId: string = req.params.org;
	const org: Organization | null = await orgModel.getOrganizationById(orgId);
	if (!org) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("org", orgId));
		return;
	}
	next();
};

const courseExists = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
	const orgId: string = req.params.org;
	const id: string = req.params.course;
	const course: Course | null = await courseModel.getCourseByIdFromOrg(orgId, id);
	if (!course) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("course", id));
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

const validateOrgBody = (req: Request, res: Response, next: NextFunction): void => {
	let fields: any = {};
	if (!req.body) {
		fields.name = MISSING;
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}

	const { name } = req.body;
	fields = validateStringField(name, "name", fields);
	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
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
	} else if (typeof year !== "number" || year < lowestYear || year > highestYear) {
		fields.year = `${EXPECT_NUMBER} between ${lowestYear} and ${highestYear}`;
	}
	return fields;
};

const validateSectionAvg = (avg: number, fields: any): any => {
	if (avg === undefined) {
		fields.avg = MISSING;
	} else if (typeof avg !== "number" || avg < 0 || avg > 100) {
		fields.avg = `${EXPECT_NUMBER} between 0 and 100`;
	}
	return fields;
};

const validateZeroPositiveNum = (value: number, fieldName: string, fields: any): any => {
	if (value === undefined) {
		fields[fieldName] = MISSING;
	} else if (typeof value !== "number" || value < 0) {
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
	fields = validateZeroPositiveNum(pass, "pass", fields);
	fields = validateZeroPositiveNum(fail, "fail", fields);
	fields = validateZeroPositiveNum(audit, "audit", fields);

	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

export { organizationExists, courseExists, validateOrgBody, validateCourseBody, validateSectionBody };
