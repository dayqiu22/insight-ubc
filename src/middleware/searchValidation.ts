import { NextFunction, Request, Response } from "express";
import StatusCodes from "http-status-codes";
import {
	COURSE_OFFERINGS_KIND,
	EXPECT_COURSE_OFFERINGS,
	EXPECT_KIND,
	EXPECT_OBJECT,
	FACILITIES_KIND,
	MISSING,
	validationFailedResponse,
} from "../helpers/reqResConstsHelpers";

const validateObjectField = (value: unknown, fieldName: string, fields: Record<string, string>): void => {
	if (value === undefined) {
		fields[fieldName] = MISSING;
		return;
	}

	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		fields[fieldName] = EXPECT_OBJECT;
	}
};

const validateSearchBody = (req: Request, res: Response, next: NextFunction): void => {
	const fields: Record<string, string> = {};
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
	} else if (typeof kind !== "string" || (kind !== COURSE_OFFERINGS_KIND && kind !== FACILITIES_KIND)) {
		fields.kind = EXPECT_KIND;
	}

	validateObjectField(query, "query", fields);

	if (Object.keys(fields).length > 0) {
		res.status(StatusCodes.UNPROCESSABLE_ENTITY).json(validationFailedResponse(fields));
		return;
	}
	next();
};

export { validateSearchBody };
