import { ApplyToken } from "../../../models/search";
import { ApplyStrategy } from "./ApplyStrategy";
import { MaxStrategy, MinStrategy, AvgStrategy, SumStrategy, CountStrategy } from "./AggregationStrategies";
import { InvalidQueryError, QueryError } from "../searchErrors";

export class ApplyStrategyFactory {
	private static strategies: Record<string, ApplyStrategy> = {
		[ApplyToken.MAX]: new MaxStrategy(),
		[ApplyToken.MIN]: new MinStrategy(),
		[ApplyToken.AVG]: new AvgStrategy(),
		[ApplyToken.SUM]: new SumStrategy(),
		[ApplyToken.COUNT]: new CountStrategy(),
	};

	public static getStrategy(token: ApplyToken): ApplyStrategy {
		const strategy = this.strategies[token];
		if (!strategy) {
			throw new InvalidQueryError(QueryError.INVALID_APPLYTOKEN);
		}
		return strategy;
	}
}
