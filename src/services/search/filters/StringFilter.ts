import { FilterStrategy } from "./FilterStrategy";
import { CO_SFIELDS, FA_SFIELDS } from "../searchConsts";
import { InvalidQueryError, QueryError } from "../searchErrors";

export class IsFilter implements FilterStrategy {
	private invalidFormatMessage: string = QueryError.INVALID_IS_FORMAT;
	private invalidAsteriskMessage: string = QueryError.INVALID_ASTERISK_PLACEMENT;
	private validFields: string[] = CO_SFIELDS.concat(FA_SFIELDS);

	private validateFilter(filter: any): void {
		const sfield = Object.keys(filter)[0];
		const svalue = filter[sfield];
		if (!this.validFields.includes(sfield) || Object.keys(filter).length !== 1 || typeof svalue !== "string") {
			throw new InvalidQueryError(this.invalidFormatMessage);
		} else {
			let stripped = svalue.trim();
			if (stripped.startsWith("*")) stripped = stripped.substring(1);
			if (stripped.endsWith("*")) stripped = stripped.substring(0, stripped.length - 1);
			if (stripped.includes("*")) throw new InvalidQueryError(this.invalidAsteriskMessage);
		}
	}

	public evaluate<Type>(filter: any, resources: Type[]): Type[] {
		this.validateFilter(filter);
		const sfield = Object.keys(filter)[0];
		const svalue = filter[sfield];
		return this.getBySField(sfield as keyof Type, svalue, resources);
	}

	private getBySField<Type>(sfield: keyof Type, svalue: string, resources: Type[]): Type[] {
		if (svalue.startsWith("*") && svalue.endsWith("*")) {
			const substring = svalue.slice(1, -1);
			return resources.filter((resource) => (resource[sfield] as string).includes(substring));
		} else if (svalue.startsWith("*")) {
			const suffix = svalue.slice(1);
			return resources.filter((resource) => (resource[sfield] as string).endsWith(suffix));
		} else if (svalue.endsWith("*")) {
			const prefix = svalue.slice(0, -1);
			return resources.filter((resource) => (resource[sfield] as string).startsWith(prefix));
		} else {
			return resources.filter((resource) => resource[sfield] === (svalue as unknown));
		}
	}
}
