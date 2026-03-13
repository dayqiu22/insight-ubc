import {
	CO_MFIELDS,
	CO_SFIELDS,
	FA_MFIELDS,
	FA_SFIELDS,
	MComparator,
	FilterType,
	QueryError,
	Order,
	SortDirection,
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
	} else if (svalue.includes("*") && !(svalue.startsWith("*") || svalue.endsWith("*"))) {
		throw new Error(QueryError.INVALID_ASTERISK_PLACEMENT);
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
	const projectedRes = result.map((item) => {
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

const sortResources = <Type>(result: Type[], order: Order): any[] => {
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

export { filterResources, projectResources, orderResources, sortResources };
