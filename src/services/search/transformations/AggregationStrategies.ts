import Decimal from "decimal.js";
import { ApplyStrategy } from "./ApplyStrategy";

const calculateTotal = <Type>(validItems: Type[], field: keyof Type): Decimal => {
	return validItems.reduce((acc: Decimal, item: Type) => acc.add(new Decimal(item[field] as number)), new Decimal(0));
};

export class MaxStrategy implements ApplyStrategy {
	public calculate<Type>(validItems: Type[], field: keyof Type): number {
		const vals = validItems.map((item: Type) => Number(item[field]));
		return vals.length > 0 ? Math.max(...vals) : 0;
	}
}

export class MinStrategy implements ApplyStrategy {
	public calculate<Type>(validItems: Type[], field: keyof Type): number {
		const vals = validItems.map((item: Type) => Number(item[field]));
		return vals.length > 0 ? Math.min(...vals) : 0;
	}
}

export class AvgStrategy implements ApplyStrategy {
	public calculate<Type>(validItems: Type[], field: keyof Type): number {
		if (validItems.length === 0) return 0;
		const total = calculateTotal(validItems, field);
		const avg = total.toNumber() / validItems.length;
		return Number(avg.toFixed(2));
	}
}

export class SumStrategy implements ApplyStrategy {
	public calculate<Type>(validItems: Type[], field: keyof Type): number {
		if (validItems.length === 0) return 0;
		const total = calculateTotal(validItems, field);
		return Number(total.toFixed(2));
	}
}

export class CountStrategy implements ApplyStrategy {
	public calculate<Type>(validItems: Type[], field: keyof Type): number {
		const uniqueValues = new Set(validItems.map((item: Type) => item[field]));
		return uniqueValues.size;
	}
}
