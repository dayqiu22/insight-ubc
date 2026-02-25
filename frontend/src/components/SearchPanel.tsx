import { useMemo, useState } from "react";
import { executeSearch, FilterType, SearchPayload, SearchResultRecord } from "../api/uniflow";

type FieldType = "string" | "number";
type ComparisonOperator = FilterType.IS | FilterType.EQ | FilterType.GT | FilterType.LT;
type LogicalOperator = FilterType.AND | FilterType.OR;

interface SearchField {
	key: string;
	label: string;
	type: FieldType;
}

interface FilterRule {
	id: string;
	field: string;
	operator: ComparisonOperator;
	value: string;
}

const SEARCH_FIELDS: SearchField[] = [
	{ key: "dept", label: "Department", type: "string" },
	{ key: "code", label: "Course Code", type: "string" },
	{ key: "title", label: "Title", type: "string" },
	{ key: "uuid", label: "Section UUID", type: "string" },
	{ key: "instructor", label: "Instructor", type: "string" },
	{ key: "year", label: "Year", type: "number" },
	{ key: "avg", label: "Average", type: "number" },
	{ key: "pass", label: "Pass", type: "number" },
	{ key: "fail", label: "Fail", type: "number" },
	{ key: "audit", label: "Audit", type: "number" },
];

const STRING_OPERATORS: ComparisonOperator[] = [FilterType.IS];
const NUMBER_OPERATORS: ComparisonOperator[] = [FilterType.EQ, FilterType.GT, FilterType.LT];

let ruleSequence = 0;

function createRuleId(): string {
	ruleSequence += 1;
	return `rule_${Date.now()}_${ruleSequence}`;
}

function createDefaultRule(): FilterRule {
	return {
		id: createRuleId(),
		field: "dept",
		operator: FilterType.IS,
		value: "",
	};
}

function getField(fieldKey: string): SearchField {
	const field = SEARCH_FIELDS.find((entry) => entry.key === fieldKey);
	return field ?? SEARCH_FIELDS[0];
}

function getAllowedOperators(fieldType: FieldType): ComparisonOperator[] {
	return fieldType === "string" ? STRING_OPERATORS : NUMBER_OPERATORS;
}

function normalizeOperator(fieldType: FieldType, currentOperator: ComparisonOperator): ComparisonOperator {
	const allowedOperators = getAllowedOperators(fieldType);
	return allowedOperators.includes(currentOperator) ? currentOperator : allowedOperators[0];
}

function buildRuleFilter(rule: FilterRule): {
	filter?: Record<string, Record<string, string | number>>;
	error?: string;
} {
	const field = getField(rule.field);
	const rawValue = rule.value.trim();
	if (rawValue.length === 0) {
		return {};
	}

	if (field.type === "number") {
		const numericValue = Number(rawValue);
		if (!Number.isFinite(numericValue)) {
			return { error: `${field.label} must be a valid number.` };
		}
		if (rule.operator === FilterType.IS) {
			return { error: `${field.label} cannot use IS.` };
		}
		return {
			filter: {
				[rule.operator]: {
					[rule.field]: numericValue,
				},
			},
		};
	}

	if (rule.operator !== FilterType.IS) {
		return { error: `${field.label} only supports IS.` };
	}

	return {
		filter: {
			[rule.operator]: {
				[rule.field]: rawValue,
			},
		},
	};
}

export default function SearchPanel() {
	const [rules, setRules] = useState<FilterRule[]>([createDefaultRule()]);
	const [logicalOperator, setLogicalOperator] = useState<LogicalOperator>(FilterType.AND);
	const [negateWhere, setNegateWhere] = useState(false);

	const allColumns = useMemo(() => SEARCH_FIELDS.map((field) => field.key), []);
	const [selectedColumns, setSelectedColumns] = useState<string[]>(["dept", "code", "avg", "year"]);
	const [orderBy, setOrderBy] = useState<string>("");

	const [results, setResults] = useState<SearchResultRecord[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const updateRule = (ruleId: string, partial: Partial<FilterRule>): void => {
		setRules((currentRules) =>
			currentRules.map((rule) => {
				if (rule.id !== ruleId) {
					return rule;
				}

				const nextRule: FilterRule = { ...rule, ...partial };
				const field = getField(nextRule.field);
				nextRule.operator = normalizeOperator(field.type, nextRule.operator);
				return nextRule;
			})
		);
	};

	const addRule = (): void => {
		setRules((currentRules) => [...currentRules, createDefaultRule()]);
	};

	const removeRule = (ruleId: string): void => {
		setRules((currentRules) => {
			const nextRules = currentRules.filter((rule) => rule.id !== ruleId);
			return nextRules.length > 0 ? nextRules : [createDefaultRule()];
		});
	};

	const handleToggleColumn = (column: string): void => {
		setSelectedColumns((currentColumns) => {
			const isSelected = currentColumns.includes(column);
			const nextColumns = isSelected
				? currentColumns.filter((currentColumn) => currentColumn !== column)
				: [...currentColumns, column];

			if (!nextColumns.includes(orderBy)) {
				setOrderBy("");
			}

			return nextColumns;
		});
	};

	const handleSearch = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
		event.preventDefault();
		setError(null);

		if (selectedColumns.length === 0) {
			setError("Select at least one column.");
			return;
		}

		const compiledFilters: Array<Record<string, Record<string, string | number>>> = [];
		for (const rule of rules) {
			const builtRule = buildRuleFilter(rule);
			if (builtRule.error) {
				setError(builtRule.error);
				return;
			}
			if (builtRule.filter) {
				compiledFilters.push(builtRule.filter);
			}
		}

		if (negateWhere && compiledFilters.length === 0) {
			setError("Add at least one filter before using NOT.");
			return;
		}

		let whereClause: Record<string, unknown> = {};
		if (compiledFilters.length === 1) {
			whereClause = compiledFilters[0];
		} else if (compiledFilters.length > 1) {
			whereClause = {
				[logicalOperator]: compiledFilters,
			};
		}

		if (negateWhere && compiledFilters.length > 0) {
			whereClause = {
				NOT: whereClause,
			};
		}

		const payload: SearchPayload = {
			kind: "course_offerings",
			query: {
				WHERE: whereClause,
				OPTIONS: {
					COLUMNS: selectedColumns,
					...(orderBy.length > 0 ? { ORDER: orderBy } : {}),
				},
			},
		};

		try {
			setLoading(true);
			const data = await executeSearch(payload);
			setResults(data);
		} catch (unknownError) {
			const apiError = unknownError as { message?: string };
			setError(apiError.message ?? "Search failed");
		} finally {
			setLoading(false);
		}
	};

	const resultColumns = selectedColumns;

	return (
		<div className="app-content app-content-search">
			<div className="column courses-column">
				<div className="column-header">
					<h2>Search Filters</h2>
				</div>
				<form className="form search-form" onSubmit={handleSearch}>
					<div className="search-row search-logic-row">
						<div className="search-field-block">
							<label htmlFor="search-logic">Group operator</label>
							<select
								id="search-logic"
								value={logicalOperator}
								onChange={(event) => setLogicalOperator(event.target.value as LogicalOperator)}
							>
								<option value={FilterType.AND}>AND</option>
								<option value={FilterType.OR}>OR</option>
							</select>
						</div>
						<label className="search-checkbox">
							<input type="checkbox" checked={negateWhere} onChange={(event) => setNegateWhere(event.target.checked)} />
							Apply NOT to final filter group
						</label>
					</div>

					<div className="search-rules">
						{rules.map((rule) => {
							const field = getField(rule.field);
							const operators = getAllowedOperators(field.type);
							return (
								<div key={rule.id} className="search-row search-rule-row">
									<select value={rule.field} onChange={(event) => updateRule(rule.id, { field: event.target.value })}>
										{SEARCH_FIELDS.map((searchField) => (
											<option key={searchField.key} value={searchField.key}>
												{searchField.label}
											</option>
										))}
									</select>
									<select
										value={rule.operator}
										onChange={(event) => updateRule(rule.id, { operator: event.target.value as ComparisonOperator })}
									>
										{operators.map((operator) => (
											<option key={operator} value={operator}>
												{operator}
											</option>
										))}
									</select>
									<input
										type={field.type === "number" ? "number" : "text"}
										step={field.key === "avg" ? "0.1" : "1"}
										placeholder={field.type === "number" ? "Enter number" : "Enter text (wildcards * allowed)"}
										value={rule.value}
										onChange={(event) => updateRule(rule.id, { value: event.target.value })}
									/>
									<button type="button" className="btn btn-sm btn-danger" onClick={() => removeRule(rule.id)}>
										Remove
									</button>
								</div>
							);
						})}
					</div>

					<div className="search-rule-actions">
						<button type="button" className="btn btn-secondary" onClick={addRule}>
							+ Add Filter
						</button>
					</div>

					<div className="search-columns">
						<h3>Columns</h3>
						<div className="search-column-actions">
							<button type="button" className="btn btn-sm btn-secondary" onClick={() => setSelectedColumns(allColumns)}>
								Select all
							</button>
							<button type="button" className="btn btn-sm btn-secondary" onClick={() => setSelectedColumns([])}>
								Clear all
							</button>
						</div>
						<div className="search-column-grid">
							{SEARCH_FIELDS.map((field) => (
								<label key={field.key} className="search-column-option">
									<input
										type="checkbox"
										checked={selectedColumns.includes(field.key)}
										onChange={() => handleToggleColumn(field.key)}
									/>
									{field.label}
								</label>
							))}
						</div>
					</div>

					<div className="search-order-row">
						<label htmlFor="search-order">Order by (optional)</label>
						<select id="search-order" value={orderBy} onChange={(event) => setOrderBy(event.target.value)}>
							<option value="">None</option>
							{selectedColumns.map((column) => {
								const label = getField(column).label;
								return (
									<option key={column} value={column}>
										{label}
									</option>
								);
							})}
						</select>
					</div>

					<div className="form-actions">
						<button type="submit" className="btn btn-primary" disabled={loading}>
							{loading ? "Searching..." : "Run Search"}
						</button>
					</div>
					{error ? <div className="error">{error}</div> : null}
				</form>
			</div>

			<div className="column sections-column">
				<div className="column-header">
					<h2>Results {results.length > 0 ? `(${results.length})` : ""}</h2>
				</div>
				<div className="list search-results-list">
					{loading ? <div className="loading">Loading results...</div> : null}
					{!loading && results.length === 0 ? (
						<div className="empty-state">Build filters and run search to see results.</div>
					) : null}
					{results.length > 0 ? (
						<table className="search-results-table">
							<thead>
								<tr>
									{resultColumns.map((column) => (
										<th key={column}>{column}</th>
									))}
								</tr>
							</thead>
							<tbody>
								{results.map((row, index) => (
									<tr key={`${index}-${row.uuid ?? row.code ?? "result"}`}>
										{resultColumns.map((column) => (
											<td key={`${index}-${column}`}>{row[column] ?? ""}</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					) : null}
				</div>
			</div>
		</div>
	);
}
