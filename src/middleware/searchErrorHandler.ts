import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { invalidQueryResponse, tooLongResponse } from "../helpers/reqResConstsHelpers";
import { InvalidQueryError, TooManyResultsError } from "../services/search/searchErrors";

const handleSearchError = (error: unknown, _req: Request, res: Response, next: NextFunction): void => {
	if (error instanceof TooManyResultsError) {
		res.status(StatusCodes.REQUEST_TOO_LONG).json(tooLongResponse(error.limit));
		return;
	}

	if (error instanceof InvalidQueryError) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
		return;
	}

	next(error);
};

export { handleSearchError };
