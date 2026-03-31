import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Query } from "../services/search/searchTypes";
import { performSearch } from "../services/search/evaluateQuery";

const postSearch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
	const query: Query = req.body.query;
	const isV1 = req.originalUrl.includes("/v1");
	const kind = req.body.kind;
	try {
		const result = await performSearch(query, kind, isV1);
		res.status(StatusCodes.OK).json(result);
	} catch (error) {
		next(error);
	}
};

export { postSearch };
