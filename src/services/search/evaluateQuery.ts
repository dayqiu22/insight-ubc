import { MAX_RESULT_LIMIT } from "./searchConsts";
import { FilterType, Sort, SortDirection, Transformations, ApplyToken, Query } from "../../models/search";
import { FilterStrategyFactory } from "./filters/FilterStrategyFactory";
import { validateQuery } from "./validateQuery";
import { DatasetHandlerFactory } from "./datasets/DatasetHandlerFactory";
import { ApplyStrategyFactory } from "./transformations/ApplyStrategyFactory";
import { TooManyResultsError } from "./searchErrors";

export const performSearch = async (query: Query, kind: string, isV1: boolean): Promise<any[]> => {
	validateQuery(query, kind, isV1);

	const where = query.WHERE;
	let resources = await DatasetHandlerFactory.getHandler(kind).generateResources();
	resources = await filterResources(where, resources);

	if (query.TRANSFORMATIONS) {
		resources = groupAndTransform(resources, query.TRANSFORMATIONS);
	}

	const columns = query.OPTIONS.COLUMNS;
	resources = projectResources(resources, columns);

	const order = query.OPTIONS.ORDER;
	if (typeof order === "string") {
		resources = sortResources(resources, { dir: SortDirection.UP, keys: [order] });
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

const compareSortableValues = (left: unknown, right: unknown): number => {
	if (left === undefined || right === undefined) {
		return 0;
	}

	if (typeof left === "number" && typeof right === "number") {
		return left - right;
	}

	const leftString = String(left);
	const rightString = String(right);
	if (leftString < rightString) {
		return -1;
	}

	if (leftString > rightString) {
		return 1;
	}

	return 0;
};

const orderResources = <Type>(result: Type[], order: string): any[] => {
	return sortResources(result, { dir: SortDirection.UP, keys: [order] });
};

const sortResources = <Type>(result: Type[], order: Sort): any[] => {
	const sortedRes = result.sort((a: any, b: any) => {
		for (const key of order.keys) {
			const av = a[key];
			const bv = b[key];
			const comparison = compareSortableValues(av, bv);
			if (comparison !== 0) {
				return order.dir === SortDirection.UP ? comparison : -comparison;
			}
		}
		return 0;
	});
	return sortedRes;
};

const groupAndTransform = <Type>(result: Type[], transformations: Transformations): any[] => {
	const sortedResult = sortResources(result, { dir: SortDirection.UP, keys: transformations.GROUP });
	const groupedResults = groupResults(sortedResult, transformations.GROUP);
	const applyRules = parseApplyRules<Type>(transformations.APPLY);
	return aggregateGroups(groupedResults, transformations.GROUP, applyRules);
};

const groupResults = <Type>(sortedResult: Type[], groupKeys: string[]): Map<string, Type[]> => {
	const groupedResults = new Map<string, Type[]>();
	for (const item of sortedResult) {
		const key = groupKeys.map((col: string) => item[col as keyof Type]).join(",");
		if (!groupedResults.has(key)) {
			groupedResults.set(key, []);
		}
		groupedResults.get(key)!.push(item);
	}
	return groupedResults;
};

const parseApplyRules = <Type>(apply: any[]): any[] => {
	return apply.map((rule: any) => {
		const applyKey = Object.keys(rule)[0];
		const applyToken = Object.keys(rule[applyKey])[0] as ApplyToken;
		const field = rule[applyKey][applyToken] as keyof Type;
		const strategy = ApplyStrategyFactory.getStrategy(applyToken);
		return { applyKey, field, strategy };
	});
};

const aggregateGroups = <Type>(groupedResults: Map<string, Type[]>, groupKeys: string[], applyRules: any[]): any[] => {
	const aggregatedResults: any[] = [];
	for (const group of groupedResults.values()) {
		const groupResult: any = {};
		const firstItem = group[0];
		for (const g of groupKeys) {
			groupResult[g] = firstItem[g as keyof Type];
		}
		applyTransformRules(groupResult, group, applyRules);
		aggregatedResults.push(groupResult);
	}
	return aggregatedResults;
};

const applyTransformRules = <Type>(groupResult: any, group: Type[], applyRules: any[]): any => {
	for (const rule of applyRules) {
		const validItems = group.filter((item: Type) => item[rule.field as keyof Type] !== undefined);
		groupResult[rule.applyKey] = rule.strategy.calculate(validItems, rule.field);
	}
};

export { filterResources, projectResources, orderResources, sortResources, groupAndTransform };
