export const getFilteredResourcesBySField = <Type>(sfield: keyof Type, svalue: string, resources: Type[]): Type[] => {
	if (svalue.startsWith("*") && svalue.endsWith("*")) {
		const substring = svalue.slice(1, -1);
		return resources.filter((resource) => {
			if (typeof resource[sfield] !== "string") {
				return false;
			}
			return (resource[sfield] as string).includes(substring);
		});
	} else if (svalue.startsWith("*")) {
		const suffix = svalue.slice(1);
		return resources.filter((resource) => {
			if (typeof resource[sfield] !== "string") {
				return false;
			}
			return (resource[sfield] as string).endsWith(suffix);
		});
	} else if (svalue.endsWith("*")) {
		const prefix = svalue.slice(0, -1);
		return resources.filter((resource) => {
			if (typeof resource[sfield] !== "string") {
				return false;
			}
			return (resource[sfield] as string).startsWith(prefix);
		});
	} else {
		return resources.filter((resource) => {
			return resource[sfield] === (svalue as unknown);
		});
	}
};

export const getFilteredResourcesByMField = <Type>(
	mfield: keyof Type,
	mvalue: number,
	operator: "LT" | "GT" | "EQ",
	resources: Type[]
): Type[] => {
	if (operator === "LT") {
		return resources.filter((resource) => {
			if (typeof resource[mfield] !== "number") {
				return false;
			}
			return (resource[mfield] as number) < mvalue;
		});
	} else if (operator === "GT") {
		return resources.filter((resource) => {
			if (typeof resource[mfield] !== "number") {
				return false;
			}
			return (resource[mfield] as number) > mvalue;
		});
	} else {
		return resources.filter((resource) => {
			if (typeof resource[mfield] !== "number") {
				return false;
			}
			return (resource[mfield] as number) === mvalue;
		});
	}
};
