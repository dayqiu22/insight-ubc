import { FilterType } from "../api/uniflow";

type FieldType = "string" | "number";

export const AVAILABLE_FIELDS: { key: string; label: string; type: FieldType }[] = [
	// Course Fields
	{ key: "dept", label: "Department", type: "string" },
	{ key: "code", label: "Course Code", type: "string" },
	{ key: "title", label: "Title", type: "string" },
	// Section Fields
	{ key: "instructor", label: "Instructor", type: "string" },
	{ key: "year", label: "Year", type: "number" },
	{ key: "avg", label: "Avg Grade", type: "number" },
	{ key: "pass", label: "Pass Count", type: "number" },
	{ key: "fail", label: "Fail Count", type: "number" },
	{ key: "audit", label: "Audit Count", type: "number" },
];

export const OPERATORS = {
	string: [{ value: FilterType.IS, label: "IS" }],
	number: [
		{ value: FilterType.EQ, label: "=" },
		{ value: FilterType.GT, label: ">" },
		{ value: FilterType.LT, label: "<" },
	],
};

// --- Recursive State Types ---
type RuleNode = { type: "rule"; id: string; field: string; operator: FilterType; value: string };
type GroupNode = {
	type: "group";
	id: string;
	logic: FilterType.AND | FilterType.OR | FilterType.NOT;
	children: TreeNode[];
};
export type TreeNode = GroupNode | RuleNode;
