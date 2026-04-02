import { FilterStrategy } from "./FilterStrategy";
import { CO_MFIELDS, FA_MFIELDS } from "../searchConsts";
import { InvalidQueryError, QueryError } from "../searchErrors";

abstract class ComparisonFilter {
	protected abstract invalidFormatMessage: string;
	protected validFields: string[] = CO_MFIELDS.concat(FA_MFIELDS);
	protected mfield!: string;
	protected mvalue!: number;

	protected initialize(filter: any): void {
		this.mfield = Object.keys(filter)[0];
		this.mvalue = filter[this.mfield];
	}

	protected validateFilter(filter: any): void {
		this.initialize(filter);
		if (
			!this.validFields.includes(this.mfield) ||
			Object.keys(filter).length !== 1 ||
			typeof this.mvalue !== "number"
		) {
			throw new InvalidQueryError(this.invalidFormatMessage);
		}
	}
}

export class LtFilter extends ComparisonFilter implements FilterStrategy {
	protected invalidFormatMessage: string = QueryError.INVALID_LT_FORMAT;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		this.validateFilter(filter);
		return resources.filter((item: any) => item[this.mfield] < this.mvalue);
	}
}

export class GtFilter extends ComparisonFilter implements FilterStrategy {
	protected invalidFormatMessage: string = QueryError.INVALID_GT_FORMAT;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		this.validateFilter(filter);
		return resources.filter((item: any) => item[this.mfield] > this.mvalue);
	}
}

export class EqFilter extends ComparisonFilter implements FilterStrategy {
	protected invalidFormatMessage: string = QueryError.INVALID_EQ_FORMAT;

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		this.validateFilter(filter);
		return resources.filter((item: any) => item[this.mfield] === this.mvalue);
	}
}
