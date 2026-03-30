import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { invalidQueryResponse, tooLongResponse } from "../helpers/reqResConstsHelpers";
import { Query, MAX_RESULT_LIMIT } from "../services/search/searchTypes";
import { performSearch } from "../services/search/evaluateQuery";

const postSearch = async (req: Request, res: Response): Promise<void> => {
	const query: Query = req.body.query;
	const isV1 = req.originalUrl.includes("/v1");
	const kind = req.body.kind;
	try {
		const result = await performSearch(query, kind, isV1);
		if (result.length > MAX_RESULT_LIMIT) {
			res.status(StatusCodes.REQUEST_TOO_LONG).json(tooLongResponse(MAX_RESULT_LIMIT));
			return;
		}
		res.status(StatusCodes.OK).json(result);
	} catch (error: any) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
	}
};

export { postSearch };
