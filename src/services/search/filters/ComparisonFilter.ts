import { FilterStrategy } from "./FilterStrategy";
import { CO_MFIELDS, FA_MFIELDS } from "../searchTypes";
import { QueryError } from "../searchErrors";

abstract class ComparisonFilter {
	protected abstract invalidFormatMessage: string;
	protected validFields: string[] = CO_MFIELDS.concat(FA_MFIELDS);

	protected validateFilter(filter: any): void {
		const mfield = Object.keys(filter)[0];
		const mvalue = filter[mfield];
		if (!this.validFields.includes(mfield) || Object.keys(filter).length !== 1 || typeof mvalue !== "number") {
			throw new Error(this.invalidFormatMessage);
		}
	}
}

export class LtFilter extends ComparisonFilter implements FilterStrategy {
	protected invalidFormatMessage: string = QueryError.INVALID_LT_FORMAT;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		this.validateFilter(filter);
		const mfield = Object.keys(filter)[0];
		const mvalue = filter[mfield];
		return resources.filter((item: any) => item[mfield] < mvalue);
	}
}

export class GtFilter extends ComparisonFilter implements FilterStrategy {
	protected invalidFormatMessage: string = QueryError.INVALID_GT_FORMAT;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		this.validateFilter(filter);
		const mfield = Object.keys(filter)[0];
		const mvalue = filter[mfield];
		return resources.filter((item: any) => item[mfield] > mvalue);
	}
}

export class EqFilter extends ComparisonFilter implements FilterStrategy {
	protected invalidFormatMessage: string = QueryError.INVALID_EQ_FORMAT;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		this.validateFilter(filter);
		const mfield = Object.keys(filter)[0];
		const mvalue = filter[mfield];
		return resources.filter((item: any) => item[mfield] === mvalue);
	}
}
