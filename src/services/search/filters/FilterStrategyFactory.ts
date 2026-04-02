import { FilterType } from "../../../models/search";
import { FilterStrategy } from "./FilterStrategy";
import { AndFilter, OrFilter, NotFilter } from "./LogicFilter";
import { LtFilter, GtFilter, EqFilter } from "./ComparisonFilter";
import { IsFilter } from "./StringFilter";
import { InvalidQueryError, QueryError } from "../searchErrors";

export class FilterStrategyFactory {
	private static strategies: Record<FilterType, FilterStrategy> = {
		[FilterType.AND]: new AndFilter(),
		[FilterType.OR]: new OrFilter(),
		[FilterType.NOT]: new NotFilter(),
		[FilterType.LT]: new LtFilter(),
		[FilterType.GT]: new GtFilter(),
		[FilterType.EQ]: new EqFilter(),
		[FilterType.IS]: new IsFilter(),
	};

	public static getStrategy(filterType: FilterType): FilterStrategy {
		if (!this.strategies[filterType]) {
			throw new InvalidQueryError(QueryError.INVALID_WHERE_FORMAT);
		}
		return this.strategies[filterType];
	}
}
