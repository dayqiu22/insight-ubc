import { DatasetHandlerFactory } from "./datasets/DatasetHandlerFactory";
import { DatasetHandler } from "./datasets/DatasetHandler";
import { InvalidQueryError, QueryError } from "./searchErrors";
import { Query, ApplyRule, ApplyToken, Order, Options, SortDirection } from "../../models/search";
import { ALL_MFIELDS } from "./searchConsts";

export const validateQuery = (query: Query, kind: string, isV1: boolean): void => {
	const where = query.WHERE;
	validateWhere(where);

	const handler: DatasetHandler = DatasetHandlerFactory.getHandler(kind);

	let applyKeys: string[] | undefined = undefined;
	if (query.TRANSFORMATIONS) {
		applyKeys = validateTransformations(query.TRANSFORMATIONS, handler, isV1);
	}

	const options = query.OPTIONS;
	validateOptions(options, handler, isV1, applyKeys);
};

const validateWhere = (where: any): void => {
	if (!where) {
		throw new InvalidQueryError(QueryError.MISSING_WHERE);
	} else if (Object.keys(where).length > 1 || typeof where !== "object" || Array.isArray(where)) {
		throw new InvalidQueryError(QueryError.INVALID_WHERE_FORMAT);
	}
};

const validateOptions = (options: Options, handler: DatasetHandler, isV1: boolean, applyKeys?: string[]): void => {
	if (!options) {
		throw new InvalidQueryError(QueryError.MISSING_OPTIONS);
	} else if (Object.keys(options).length === 0 || typeof options !== "object" || Array.isArray(options)) {
		throw new InvalidQueryError(QueryError.INVALID_OPTIONS_FORMAT);
	}
	const columns: string[] = options.COLUMNS;
	validateOptionsColumns(columns, handler, isV1, applyKeys);
	const order: Order | undefined = options.ORDER;
	validateOptionsOrder(order, columns, isV1);
};

const validateOptionsColumns = (
	columns: string[],
	handler: DatasetHandler,
	isV1: boolean,
	applyKeys?: string[]
): void => {
	if (!columns || !Array.isArray(columns) || columns.length === 0) {
		throw new InvalidQueryError(QueryError.MISSING_COLUMNS);
	}

	if (applyKeys) {
		if (!columns.every((col: string) => applyKeys.includes(col))) {
			throw new InvalidQueryError(QueryError.COLUMNS_NOT_IN_GROUP_OR_APPLY);
		}
		return;
	}

	const validFields = handler.getValidColumns();

	if (!columns.every((col: string) => validFields.includes(col))) {
		const hasMixedFields = columns.some((col: string) => {
			return !validFields.includes(col) && DatasetHandlerFactory.getAllValidFields().includes(col);
		});
		if (!isV1 && hasMixedFields) {
			throw new InvalidQueryError(QueryError.CANNOT_MIX_FIELDS);
		} else {
			throw new InvalidQueryError(QueryError.UNKNOWN_KEY_IN_COLUMNS);
		}
	}
};

const validateOptionsOrder = (order: Order | undefined, columns: string[], isV1: boolean): void => {
	if (order !== undefined) {
		if (typeof order === "string") {
			if (!columns.includes(order)) {
				throw new InvalidQueryError(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
			}
		} else if (!isV1 && typeof order === "object" && !Array.isArray(order)) {
			if (!order.dir || !(order.dir in SortDirection)) {
				throw new InvalidQueryError(QueryError.INVALID_SORT_DIRECTION);
			} else if (!Array.isArray(order.keys) || order.keys.length < 1) {
				throw new InvalidQueryError(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
			} else if (order.keys.length > 1 && !order.keys.every((key: string) => columns.includes(key))) {
				throw new InvalidQueryError(QueryError.ALL_ORDER_KEYS_IN_COLUMNS);
			} else if (order.keys.length === 1 && !columns.includes(order.keys[0])) {
				throw new InvalidQueryError(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
			}
		} else {
			throw new InvalidQueryError(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
		}
	}
};

const validateTransformations = (transformations: any, handler: DatasetHandler, isV1: boolean): string[] => {
	const group = transformations.GROUP;
	const apply = transformations.APPLY;
	if (!group) throw new InvalidQueryError(QueryError.MISSING_GROUP_IN_TRANSFORMATIONS);
	if (!apply) throw new InvalidQueryError(QueryError.MISSING_APPLY_IN_TRANSFORMATIONS);
	if (!Array.isArray(group) || group.length === 0) throw new InvalidQueryError(QueryError.INVALID_GROUP_ARRAY);
	if (!Array.isArray(apply)) throw new InvalidQueryError(QueryError.INVALID_APPLY_ARRAY);

	validateOptionsColumns(group, handler, isV1);

	const validBaseFields = handler.getValidColumns();

	const applyKeys = validateApply(apply, validBaseFields);
	return [...group, ...applyKeys];
};

const validateApply = (apply: ApplyRule[], validBaseFields: string[]): string[] => {
	const existingApplyKeys: string[] = [];
	apply.forEach((rule) => {
		const applyKey = Object.keys(rule)[0];
		if (existingApplyKeys.includes(applyKey)) throw new InvalidQueryError(QueryError.DUPLICATE_APPLYKEY);
		existingApplyKeys.push(applyKey);
		if (applyKey.includes("_") || applyKey === "") throw new InvalidQueryError(QueryError.INVALID_APPLYKEY);
		const applyOp = rule[applyKey] as any;
		const applyToken: ApplyToken = Object.keys(applyOp)[0] as ApplyToken;
		const key = applyOp[applyToken];
		if (!(applyToken in ApplyToken)) throw new InvalidQueryError(QueryError.INVALID_APPLYTOKEN);
		if (!validBaseFields.includes(key)) throw new InvalidQueryError(QueryError.INVALID_APPLY_RULE);
		if (applyToken !== ApplyToken.COUNT && !ALL_MFIELDS.includes(key)) {
			throw new InvalidQueryError(QueryError.INVALID_APPLY_TARGET);
		}
	});
	return existingApplyKeys;
};
