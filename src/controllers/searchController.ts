import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { invalidQueryResponse, tooLongResponse } from "../helpers/reqResConstsHelpers";
import { Query, MAX_RESULT_LIMIT, Order } from "../services/search/searchTypes";
import {
	filterResources,
	projectResources,
	orderResources,
	sortResources,
	applyTransformations,
} from "../services/search/evaluateQuery";
import { validateQuery } from "../services/search/validateQuery";
import { DatasetHandlerFactory } from "../services/search/datasets/DatasetHandlerFactory";

const postSearch = async (req: Request, res: Response): Promise<void> => {
	const query: Query = req.body.query;
	const isV1 = req.originalUrl.includes("/v1");
	try {
		validateQuery(query, req.body.kind, isV1);
	} catch (error: any) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
		return;
	}
	const where: any = query.WHERE;
	let filteredRes: any[] = await DatasetHandlerFactory.getHandler(req.body.kind).generateResources();
	try {
		filteredRes = await filterResources(where, filteredRes);
	} catch (error: any) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
		return;
	}
	const columns: string[] = query.OPTIONS.COLUMNS;
	let finalRes: any[] = filteredRes;
	if (query.TRANSFORMATIONS) {
		finalRes = applyTransformations(finalRes, query.TRANSFORMATIONS);
	}
	finalRes = projectResources(finalRes, columns);
	const order: Order | undefined = query.OPTIONS.ORDER;
	if (typeof order === "string") {
		finalRes = orderResources(finalRes, order);
	} else if (typeof order === "object") {
		finalRes = sortResources(finalRes, order);
	}
	if (finalRes.length > MAX_RESULT_LIMIT) {
		res.status(StatusCodes.REQUEST_TOO_LONG).json(tooLongResponse(MAX_RESULT_LIMIT));
		return;
	}
	res.status(StatusCodes.OK).json(finalRes);
};

export { postSearch };
