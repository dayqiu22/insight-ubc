import { ApplyToken } from "../searchTypes";
import { ApplyStrategy } from "./ApplyStrategy";
import { MaxStrategy, MinStrategy, AvgStrategy, SumStrategy, CountStrategy } from "./AggregationStrategies";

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
			throw new Error(`Strategy for token ${token} not found`);
		}
		return strategy;
	}
}
