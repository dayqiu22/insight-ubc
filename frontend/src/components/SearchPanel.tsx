import { useState, useMemo } from "react";
import { executeSearch, FilterType, SearchPayload } from "../api/uniflow";
import { TreeNode, FilterNodeUI, AVAILABLE_FIELDS } from "./RecursiveQueryBuilder";

const buildWhereClause = (node: TreeNode): any => {
	if (node.type === "rule") {
		const fieldDef = AVAILABLE_FIELDS.find((f) => f.key === node.field);
		if (!fieldDef) return {};
		const parsedValue = fieldDef.type === "number" ? Number(node.value) : node.value;
		return { [node.operator]: { [node.field]: parsedValue } };
	}

	if (node.type === "group") {
		if (node.children.length === 0) return {};

		if (node.logic === FilterType.NOT) {
			// NOT takes exactly one filter object, not an array
			const childClause = buildWhereClause(node.children[0]);
			return Object.keys(childClause).length > 0 ? { NOT: childClause } : {};
		}

		const childClauses = node.children.map(buildWhereClause).filter((c) => Object.keys(c).length > 0);
		if (childClauses.length === 0) return {};
		
		// If an AND/OR group only has one valid child, we can just collapse it 
		if (childClauses.length === 1) return childClauses[0]; 
		
		return { [node.logic]: childClauses };
	}
	return {};
};

export default function SearchPanel() {
	const [rootFilter, setRootFilter] = useState<TreeNode>({
		type: "group", id: "root", logic: FilterType.AND, children: []
	});

	// Column Options
	const allColumnKeys = AVAILABLE_FIELDS.map((f) => f.key);
	const [selectedColumns, setSelectedColumns] = useState<string[]>(["dept", "code", "avg", "year"]);
	const [orderBy, setOrderBy] = useState<string>("");

	const [results, setResults] = useState<any[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleToggleColumn = (col: string) => {
		setSelectedColumns((prev) => {
			const newCols = prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col];
			if (!newCols.includes(orderBy)) setOrderBy(""); // Reset order by if its column is unselected
			return newCols;
		});
	};

	const handleSearch = async (e: React.FormEvent) => {
		e.preventDefault();
		if (selectedColumns.length === 0) {
			setError("You must select at least one column to return.");
			return;
		}

		setLoading(true);
		setError(null);

		const payload: SearchPayload = {
			kind: "course_offerings",
			query: {
				WHERE: buildWhereClause(rootFilter),
				OPTIONS: {
					COLUMNS: selectedColumns,
					...(orderBy ? { ORDER: orderBy } : {}),
				},
			},
		};

		try {
			const data = await executeSearch(payload);
			setResults(data);
		} catch (err: any) {
			setError(err.message || "Search failed");
		} finally {
			setLoading(false);
		}
	};

	const headers = useMemo(() => {
		if (results.length === 0) return [];
		
		const allKeys = new Set<string>();
		results.forEach((row) => {
			Object.keys(row).forEach((key) => allKeys.add(key));
		});
		
		return Array.from(allKeys);
	}, [results]);

	return (
		<div className="app-content" style={{ gridTemplateColumns: "0.8fr 1.2fr" }}>
			<div className="column courses-column">
				<div className="column-header"><h2>Query Builder</h2></div>

				<form className="form" onSubmit={handleSearch} style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
					
					{/* WHERE Builder */}
					<div>
						<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
							<h3 style={{ fontSize: "1.1rem", margin: 0 }}>Filters</h3>
							<button
								type="button"
								className="btn btn-sm btn-secondary"
								onClick={() => {
									if (rootFilter.type === "group") {
										setRootFilter({ type: "rule", id: "root", field: "dept", operator: FilterType.IS, value: "" });
									} else {
										setRootFilter({ type: "group", id: "root", logic: FilterType.AND, children: [] });
									}
								}}
							>
								Switch to {rootFilter.type === "group" ? "Single Rule" : "Logic Group"}
							</button>
						</div>
						
						<FilterNodeUI
							isRoot={true}
							node={rootFilter}
							updateNode={(_id, newNode) => setRootFilter(newNode)}
							deleteNode={() => {}} // Cannot delete root directly
						/>
					</div>

					<hr style={{ border: "0", borderTop: "1px solid #e9ecef" }} />

					{/* OPTIONS Builder */}
					<div>
						<h3 style={{ fontSize: "1.1rem", marginBottom: "1rem" }}>Display Options</h3>
						
						<div style={{ marginBottom: "1rem" }}>
							<label style={{ display: "block", fontWeight: 600, marginBottom: "0.5rem" }}>Select Columns:</label>
							<div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
								<button type="button" className="btn btn-sm btn-secondary" onClick={() => setSelectedColumns(allColumnKeys)}>Select All</button>
								<button type="button" className="btn btn-sm btn-secondary" onClick={() => setSelectedColumns([])}>Clear All</button>
							</div>
							<div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
								{AVAILABLE_FIELDS.map((f) => (
									<label key={f.key} style={{ display: "flex", alignItems: "center", gap: "0.25rem", padding: "0.25rem 0.5rem", background: "#f8f9fa", border: "1px solid #dee2e6", borderRadius: "4px", cursor: "pointer" }}>
										<input type="checkbox" checked={selectedColumns.includes(f.key)} onChange={() => handleToggleColumn(f.key)} />
										{f.label}
									</label>
								))}
							</div>
						</div>

						<div>
							<label style={{ display: "block", fontWeight: 600, marginBottom: "0.5rem" }}>Order By (Optional):</label>
							<select
								value={orderBy}
								onChange={(e) => setOrderBy(e.target.value)}
								style={{ width: "100%", padding: "0.5rem", borderRadius: "4px", border: "1px solid #ced4da" }}
							>
								<option value="">-- None --</option>
								{selectedColumns.map((col) => {
									const label = AVAILABLE_FIELDS.find(f => f.key === col)?.label;
									return <option key={col} value={col}>{label}</option>;
								})}
							</select>
						</div>
					</div>

					<div className="form-actions">
						<button type="submit" className="btn btn-primary" disabled={loading} style={{ width: "100%" }}>
							{loading ? "Searching..." : "Execute Search"}
						</button>
					</div>
				</form>
			</div>

			<div className="column sections-column">
				<div className="column-header"><h2>Results {results.length > 0 && `(${results.length})`}</h2></div>
				<div className="list" style={{ overflowX: "auto" }}>
					{results.length === 0 && !loading && !error && (
						<div className="empty-state">Build a query and execute to see results.</div>
					)}
					{error && <div className="error">{error}</div>}
					{loading && <div className="loading">Loading results...</div>}
					{results.length > 0 && (
						<table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.9rem" }}>
							<thead>
								<tr>
									{headers.map((h) => (
										<th key={h} style={{ padding: "0.75rem", borderBottom: "2px solid #e9ecef", color: "#495057", fontWeight: 600 }}>
											{AVAILABLE_FIELDS.find(f => f.key === h)?.label || h}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{results.map((row, idx) => (
									<tr key={idx} style={{ borderBottom: "1px solid #e9ecef" }}>
										{headers.map((h) => (
											<td key={`${idx}-${h}`} style={{ padding: "0.75rem", color: "#212529" }}>{row[h] !== undefined ? row[h] : "-"}</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					)}
				</div>
			</div>
		</div>
	);
}