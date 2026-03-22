import Decimal from "decimal.js";
import {
	CO_MFIELDS,
	CO_SFIELDS,
	FA_MFIELDS,
	FA_SFIELDS,
	MComparator,
	FilterType,
	QueryError,
	Sort,
	SortDirection,
	Transformations,
	ApplyToken,
} from "../../helpers/searchConstHelpers";
import { getFilteredResourcesByMField, getFilteredResourcesBySField } from "./filterByField";

const evaluateFilter = <Type>(filterType: FilterType, filter: any, allResources: Type[]): Type[] => {
	let filterRes: Type[] = [];
	switch (filterType) {
		case FilterType.AND:
			filterRes = evaluateAnd(filter, allResources);
			break;
		case FilterType.OR:
			filterRes = evaluateOr(filter, allResources);
			break;
		case FilterType.NOT:
			filterRes = evaluateNot(filter, allResources);
			break;
		case FilterType.LT:
		case FilterType.GT:
		case FilterType.EQ:
			filterRes = evaluateComparison(filterType, filter, allResources);
			break;
		case FilterType.IS:
			filterRes = evaluateIs(filter, allResources);
			break;
		default:
			throw new Error(QueryError.INVALID_WHERE_FORMAT);
	}
	return filterRes;
};

const evaluateAnd = <Type>(filter: any, allResources: Type[]): Type[] => {
	let filterRes: Type[] = [];
	if (!Array.isArray(filter) || filter.length === 0) {
		throw new Error(QueryError.INVALID_AND_ARRAY);
	}
	const andRes: Type[][] = filter.map((subFilter): Type[] => {
		const subFilterType = Object.keys(subFilter)[0] as FilterType;
		if (!Object.values(FilterType).includes(subFilterType)) {
			throw new Error(QueryError.INVALID_AND_ARRAY);
		}
		return evaluateFilter(subFilterType, subFilter[subFilterType.toString()], allResources);
	});
	filterRes = andRes.reduce((acc, aresult) => {
		const validIds = new Set(aresult.map((r: any) => r.id));
		return acc.filter((item: any) => validIds.has(item.id));
	});
	return filterRes;
};

const evaluateOr = <Type>(filter: any, allResources: Type[]): Type[] => {
	let filterRes: Type[] = [];
	if (!Array.isArray(filter) || filter.length === 0) {
		throw new Error(QueryError.INVALID_OR_ARRAY);
	}
	const orRes: Type[][] = filter.map((subFilter): Type[] => {
		const subFilterType = Object.keys(subFilter)[0] as FilterType;
		if (!Object.values(FilterType).includes(subFilterType)) {
			throw new Error(QueryError.INVALID_OR_ARRAY);
		}
		return evaluateFilter(subFilterType, subFilter[subFilterType.toString()], allResources);
	});
	const flattendOr = orRes.flat();
	filterRes = Array.from(new Map(flattendOr.map((item: any) => [item.id, item])).values());
	return filterRes;
};

const evaluateNot = <Type>(filter: any, allResources: Type[]): Type[] => {
	let filterRes: Type[] = [];
	if (typeof filter !== "object" || Array.isArray(filter) || Object.keys(filter).length !== 1) {
		throw new Error(QueryError.INVALID_NOT_FORMAT);
	}
	const subFilterType = Object.keys(filter)[0] as FilterType;
	if (!Object.values(FilterType).includes(subFilterType)) {
		throw new Error(QueryError.INVALID_NOT_FORMAT);
	}
	const subFilterRes = evaluateFilter(subFilterType, filter[subFilterType.toString()], allResources);

	const subFilterIds = new Set(subFilterRes.map((item: any) => item.id));
	filterRes = allResources.filter((item: any) => !subFilterIds.has(item.id));
	return filterRes;
};

const evaluateComparison = <Type>(filterType: FilterType, filter: any, allResources: Type[]): Type[] => {
	let filterRes: Type[] = [];
	const mfield = Object.keys(filter)[0];
	const mvalue = filter[mfield];
	if (
		(!CO_MFIELDS.includes(mfield) && !FA_MFIELDS.includes(mfield)) ||
		Object.keys(filter).length !== 1 ||
		typeof mvalue !== "number"
	) {
		if (filterType === FilterType.LT) {
			throw new Error(QueryError.INVALID_LT_FORMAT);
		} else if (filterType === FilterType.GT) {
			throw new Error(QueryError.INVALID_GT_FORMAT);
		} else {
			throw new Error(QueryError.INVALID_EQ_FORMAT);
		}
	}

	const comparator: MComparator = filterType.toString() as MComparator;
	filterRes = getFilteredResourcesByMField(mfield as keyof Type, mvalue, comparator, allResources);
	return filterRes;
};

const evaluateIs = <Type>(filter: any, allResources: Type[]): Type[] => {
	let filterRes: Type[] = [];
	const sfield = Object.keys(filter)[0];
	const svalue = filter[sfield];
	if (
		(!CO_SFIELDS.includes(sfield) && !FA_SFIELDS.includes(sfield)) ||
		Object.keys(filter).length !== 1 ||
		typeof svalue !== "string"
	) {
		throw new Error(QueryError.INVALID_IS_FORMAT);
	} else {
		let stripped = svalue;
		if (stripped.startsWith("*")) stripped = stripped.substring(1);
		if (stripped.endsWith("*")) stripped = stripped.substring(0, stripped.length - 1);
		if (stripped.includes("*")) throw new Error(QueryError.INVALID_ASTERISK_PLACEMENT);
	}

	filterRes = getFilteredResourcesBySField(sfield as keyof Type, svalue, allResources);
	return filterRes;
};

const filterResources = async <Type>(where: any, allResources: Type[]): Promise<Type[]> => {
	let result: Type[] = [];

	if (Object.keys(where).length !== 0) {
		const parentFilterType = Object.keys(where)[0] as FilterType;
		try {
			result = evaluateFilter(parentFilterType, where[parentFilterType.toString()], allResources);
		} catch (error: any) {
			throw new Error(error.message);
		}
	} else {
		result = allResources;
	}
	return result;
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
