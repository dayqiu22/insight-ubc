import { expect } from "chai";
import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { invalidQueryResponse, tooLongResponse } from "../../src/helpers/reqResConstsHelpers";
import { handleSearchError } from "../../src/middleware/searchErrorHandler";
import { InvalidQueryError, QueryError, TooManyResultsError } from "../../src/services/search/searchErrors";

type MockResponseState = {
	statusCode?: number;
	body?: unknown;
};

const createMockResponse = (): { res: Response; state: MockResponseState } => {
	const state: MockResponseState = {};
	const res = {
		status(code: number) {
			state.statusCode = code;
			return this;
		},
		json(payload: unknown) {
			state.body = payload;
			return this;
		},
	} as unknown as Response;

	return { res, state };
};

describe("handleSearchError", () => {
	it("maps InvalidQueryError to BAD_REQUEST with the existing error payload", () => {
		const { res, state } = createMockResponse();
		let forwardedError: unknown;
		const next = ((error?: unknown) => {
			forwardedError = error;
		}) as NextFunction;

		handleSearchError(new InvalidQueryError(QueryError.INVALID_WHERE_FORMAT), {} as Request, res, next);

		expect(state.statusCode).to.equal(StatusCodes.BAD_REQUEST);
		expect(state.body).to.deep.equal(invalidQueryResponse(QueryError.INVALID_WHERE_FORMAT));
		expect(forwardedError).to.equal(undefined);
	});

	it("maps TooManyResultsError to REQUEST_TOO_LONG with the existing error payload", () => {
		const { res, state } = createMockResponse();
		let forwardedError: unknown;
		const next = ((error?: unknown) => {
			forwardedError = error;
		}) as NextFunction;

		handleSearchError(new TooManyResultsError(5000), {} as Request, res, next);

		expect(state.statusCode).to.equal(StatusCodes.REQUEST_TOO_LONG);
		expect(state.body).to.deep.equal(tooLongResponse(5000));
		expect(forwardedError).to.equal(undefined);
	});

	it("passes unknown errors through to next unchanged", () => {
		const { res, state } = createMockResponse();
		const unknownError = new Error("boom");
		let forwardedError: unknown;
		const next = ((error?: unknown) => {
			forwardedError = error;
		}) as NextFunction;

		handleSearchError(unknownError, {} as Request, res, next);

		expect(state.statusCode).to.equal(undefined);
		expect(state.body).to.equal(undefined);
		expect(forwardedError).to.equal(unknownError);
	});
});
