import { FilterStrategyFactory } from "./FilterStrategyFactory";
import { FilterStrategy } from "./FilterStrategy";
import { FilterType } from "../../../models/search";
import { InvalidQueryError, QueryError } from "../searchErrors";

abstract class LogicFilter {
	protected abstract isArray: boolean;
	protected abstract invalidFormatMessage: string;

	private validateFilter(filter: any): void {
		if (this.isArray) {
			if (!Array.isArray(filter) || filter.length === 0) {
				throw new InvalidQueryError(this.invalidFormatMessage);
			}
		} else {
			if (typeof filter !== "object" || Array.isArray(filter) || Object.keys(filter).length !== 1) {
				throw new InvalidQueryError(this.invalidFormatMessage);
			}
		}
	}

	protected evaluateSubFilters<Type>(filter: any, resources: Type[]): Type[][] {
		this.validateFilter(filter);
		let subFilterResults: Type[][] = [];
		if (this.isArray) {
			subFilterResults = filter.map((subFilter: any): Type[] => {
				const subFilterType = Object.keys(subFilter)[0] as FilterType;
				if (!Object.values(FilterType).includes(subFilterType)) {
					throw new InvalidQueryError(this.invalidFormatMessage);
				}
				const subStrategy = FilterStrategyFactory.getStrategy(subFilterType);
				return subStrategy.evaluate(subFilter[subFilterType], resources);
			});
		} else {
			const subFilterType = Object.keys(filter)[0] as FilterType;
			if (!Object.values(FilterType).includes(subFilterType)) {
				throw new InvalidQueryError(this.invalidFormatMessage);
			}
			const subStrategy = FilterStrategyFactory.getStrategy(subFilterType);
			subFilterResults.push(subStrategy.evaluate(filter[subFilterType], resources));
		}
		return subFilterResults;
	}
}

export class AndFilter extends LogicFilter implements FilterStrategy {
	protected isArray: boolean = true;
	protected invalidFormatMessage: string = QueryError.INVALID_AND_ARRAY;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		const subFilterResults = this.evaluateSubFilters(filter, resources);
		return subFilterResults.reduce((acc, aresult) => {
			const validIds = new Set(aresult.map((r: any) => r.id));
			return acc.filter((item: any) => validIds.has(item.id));
		});
	}
}

export class OrFilter extends LogicFilter implements FilterStrategy {
	protected isArray: boolean = true;
	protected invalidFormatMessage: string = QueryError.INVALID_OR_ARRAY;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		const subFilterResults = this.evaluateSubFilters(filter, resources);
		const flattendOr = subFilterResults.flat();
		return Array.from(new Map(flattendOr.map((item: any) => [item.id, item])).values());
	}
}

export class NotFilter extends LogicFilter implements FilterStrategy {
	protected isArray: boolean = false;
	protected invalidFormatMessage: string = QueryError.INVALID_NOT_FORMAT;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		const subFilterResults = this.evaluateSubFilters(filter, resources);
		const subFilterIds = new Set(subFilterResults[0].map((item: any) => item.id));
		return resources.filter((item: any) => !subFilterIds.has(item.id));
	}
}
