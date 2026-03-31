import Decimal from "decimal.js";
import { FilterType, Sort, SortDirection, Transformations, ApplyToken, Query, MAX_RESULT_LIMIT } from "./searchTypes";
import { FilterStrategyFactory } from "./filters/FilterStrategyFactory";
import { validateQuery } from "./validateQuery";
import { DatasetHandlerFactory } from "./datasets/DatasetHandlerFactory";
import { TooManyResultsError } from "./searchErrors";

export const performSearch = async (query: Query, kind: string, isV1: boolean): Promise<any[]> => {
	validateQuery(query, kind, isV1);

	const where = query.WHERE;
	let resources = await DatasetHandlerFactory.getHandler(kind).generateResources();
	resources = await filterResources(where, resources);

	if (query.TRANSFORMATIONS) {
		resources = applyTransformations(resources, query.TRANSFORMATIONS);
	}

	const columns = query.OPTIONS.COLUMNS;
	resources = projectResources(resources, columns);

	const order = query.OPTIONS.ORDER;
	if (typeof order === "string") {
		resources = orderResources(resources, order);
	} else if (typeof order === "object") {
		resources = sortResources(resources, order);
	}

	if (resources.length > MAX_RESULT_LIMIT) {
		throw new TooManyResultsError(MAX_RESULT_LIMIT);
	}

	return resources;
};

const evaluateFilter = <Type>(filterType: FilterType, filter: any, allResources: Type[]): Type[] => {
	const strategy = FilterStrategyFactory.getStrategy(filterType);
	return strategy.evaluate(filter, allResources);
};

const filterResources = async <Type>(where: any, allResources: Type[]): Promise<Type[]> => {
	if (Object.keys(where).length !== 0) {
		const parentFilterType = Object.keys(where)[0] as FilterType;
		return evaluateFilter(parentFilterType, where[parentFilterType.toString()], allResources);
	} else {
		return allResources;
	}
};

const projectResources = <Type>(result: Type[], columns: string[]): any[] => {
	const projectedRes = result.map((item: Type) => {
		const projectedItem: any = {};
		columns.forEach((col) => {
			if (Object.prototype.hasOwnProperty.call(item, col)) {
				projectedItem[col] = item[col as keyof Type];
			}
		});
		return projectedItem;
	});
	return projectedRes;
};

const orderResources = <Type>(result: Type[], order: string): any[] => {
	const sortedRes = result.sort((a, b) => {
		const av = a[order as keyof Type];
		const bv = b[order as keyof Type];

		if (av === undefined || bv === undefined) {
			return 0;
		}

		if (typeof av === "number" && typeof bv === "number") {
			return av - bv;
		}

		const as = String(av);
		const bs = String(bv);
		if (as < bs) {
			return -1;
		} else if (as > bs) {
			return 1;
		} else {
			return 0;
		}
	});
	return sortedRes;
};

const sortResources = <Type>(result: Type[], order: Sort): any[] => {
	const sortedRes = result.sort((a: any, b: any) => {
		for (const key of order.keys) {
			const av = a[key];
			const bv = b[key];

			if (av === bv) {
				continue;
			}

			if (typeof av === "number" && typeof bv === "number") {
				if (av < bv) return order.dir === SortDirection.UP ? -1 : 1;
				if (av > bv) return order.dir === SortDirection.UP ? 1 : -1;
			} else {
				const as = String(av);
				const bs = String(bv);
				if (as < bs) return order.dir === SortDirection.UP ? -1 : 1;
				if (as > bs) return order.dir === SortDirection.UP ? 1 : -1;
			}
		}
		return 0;
	});
	return sortedRes;
};

const applyTransformations = <Type>(result: Type[], transformations: Transformations): any[] => {
	const sortedResult = sortResources(result, { dir: SortDirection.UP, keys: transformations.GROUP });
	const groupedResults = new Map<string, Type[]>();
	for (const item of sortedResult) {
		const key = transformations.GROUP.map((col: string) => item[col as keyof Type]).join(",");
		if (!groupedResults.has(key)) {
			groupedResults.set(key, []);
		}
		groupedResults.get(key)!.push(item);
	}
	const aggregatedResults: any[] = [];

	for (const group of groupedResults.values()) {
		const groupResult: any = {};

		const firstItem = group[0];
		for (const g of transformations.GROUP) {
			groupResult[g] = firstItem[g as keyof Type];
		}

		applyTransformRules(groupResult, group, transformations.APPLY);
		aggregatedResults.push(groupResult);
	}
	return aggregatedResults;
};

const calculateTotal = <Type>(validItems: Type[], field: keyof Type): Decimal => {
	return validItems.reduce((acc: Decimal, item: Type) => acc.add(new Decimal(item[field] as number)), new Decimal(0));
};

const applyTransformRules = <Type>(groupResult: any, group: Type[], applyRules: any[]): any => {
	for (const rule of applyRules) {
		const applyKey = Object.keys(rule)[0];
		const applyToken = Object.keys(rule[applyKey])[0] as ApplyToken;
		const field = rule[applyKey][applyToken] as keyof Type;
		const validItems = group.filter((item: Type) => item[field] !== undefined);
		if (applyToken === ApplyToken.COUNT) {
			const uniqueValues = new Set(validItems.map((item: Type) => item[field]));
			groupResult[applyKey] = uniqueValues.size;
			continue;
		}
		const vals = validItems.map((item: Type) => Number(item[field]));
		const total = calculateTotal(validItems, field);
		if (applyToken === ApplyToken.MAX) {
			groupResult[applyKey] = vals.length > 0 ? Math.max(...vals) : 0;
		} else if (applyToken === ApplyToken.MIN) {
			groupResult[applyKey] = vals.length > 0 ? Math.min(...vals) : 0;
		} else if (applyToken === ApplyToken.AVG) {
			if (validItems.length === 0) {
				groupResult[applyKey] = 0;
			} else {
				const avg = total.toNumber() / validItems.length;
				groupResult[applyKey] = Number(avg.toFixed(2));
			}
		} else if (applyToken === ApplyToken.SUM) {
			if (validItems.length === 0) {
				groupResult[applyKey] = 0;
			} else {
				groupResult[applyKey] = Number(total.toFixed(2));
			}
		}
	}
};

export { filterResources, projectResources, orderResources, sortResources, applyTransformations };
