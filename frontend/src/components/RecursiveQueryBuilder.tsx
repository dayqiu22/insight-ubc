import { FilterType } from "../api/uniflow";
import { AVAILABLE_FIELDS, OPERATORS, TreeNode } from "../types/searchQuery";

// --- Recursive UI Component ---
export const FilterNodeUI = ({
	node,
	updateNode,
	deleteNode,
	isRoot = false,
}: {
	node: TreeNode;
	updateNode: (id: string, newNode: TreeNode) => void;
	deleteNode: (id: string) => void;
	isRoot?: boolean;
}) => {
	if (node.type === "rule") {
		const fieldDef = AVAILABLE_FIELDS.find((f) => f.key === node.field) || AVAILABLE_FIELDS[0];
		return (
			<div className="card recursive-container" style={{ marginBottom: isRoot ? "0" : "0.5rem" }}>
				<select
					value={node.field}
					onChange={(e) => {
						const newField = e.target.value;
						const newFieldDef = AVAILABLE_FIELDS.find((f) => f.key === newField)!;
						const newOp = OPERATORS[newFieldDef.type][0].value;
						updateNode(node.id, { ...node, field: newField, operator: newOp });
					}}
				>
					{AVAILABLE_FIELDS.map((f) => (
						<option key={f.key} value={f.key}>
							{f.label}
						</option>
					))}
				</select>
				<select
					value={node.operator}
					onChange={(e) => updateNode(node.id, { ...node, operator: e.target.value as FilterType })}
				>
					{OPERATORS[fieldDef.type].map((o) => (
						<option key={o.value} value={o.value}>
							{o.label}
						</option>
					))}
				</select>
				<input
					type={fieldDef.type === "number" ? "number" : "text"}
					step={fieldDef.key === "avg" ? "0.1" : "1"}
					value={node.value}
					onChange={(e) => updateNode(node.id, { ...node, value: e.target.value })}
					placeholder={fieldDef.type === "number" ? "Enter number" : "Enter text (wildcards * allowed)"}
					required
				/>
				{!isRoot && (
					<button type="button" className="btn btn-sm btn-danger" onClick={() => deleteNode(node.id)}>
						X
					</button>
				)}
			</div>
		);
	}

	// Group Rendering
	const canAddChild = node.logic !== FilterType.NOT || node.children.length === 0;

	return (
		<div
			style={{
				borderLeft: isRoot ? "none" : "3px solid #667eea",
				paddingLeft: isRoot ? "0" : "1rem",
				marginBottom: "1rem",
			}}
		>
			<div className="recursive-container">
				<select
					value={node.logic}
					onChange={(e) =>
						updateNode(node.id, { ...node, logic: e.target.value as FilterType.AND | FilterType.OR | FilterType.NOT })
					}
					style={{ fontWeight: "bold" }}
				>
					<option value={FilterType.AND}>AND</option>
					<option value={FilterType.OR}>OR</option>
					<option value={FilterType.NOT}>NOT</option>
				</select>

				{canAddChild && (
					<>
						<button
							type="button"
							className="btn btn-sm btn-secondary"
							onClick={() =>
								updateNode(node.id, {
									...node,
									children: [
										...node.children,
										{ type: "rule", id: crypto.randomUUID(), field: "dept", operator: FilterType.IS, value: "" },
									],
								})
							}
						>
							+ Rule
						</button>
						<button
							type="button"
							className="btn btn-sm btn-secondary"
							onClick={() =>
								updateNode(node.id, {
									...node,
									children: [
										...node.children,
										{ type: "group", id: crypto.randomUUID(), logic: FilterType.AND, children: [] },
									],
								})
							}
						>
							+ Group
						</button>
					</>
				)}
				{!isRoot && (
					<button
						type="button"
						className="btn btn-sm btn-danger search-filter-delete"
						onClick={() => deleteNode(node.id)}
					>
						Delete Group
					</button>
				)}
			</div>

			<div className="recursive-children">
				{node.children.map((child) => (
					<FilterNodeUI
						key={child.id}
						node={child}
						updateNode={(id, newNode) => {
							const newChildren = node.children.map((c) => (c.id === id ? newNode : c));
							updateNode(node.id, { ...node, children: newChildren });
						}}
						deleteNode={(id) => {
							const newChildren = node.children.filter((c) => c.id !== id);
							updateNode(node.id, { ...node, children: newChildren });
						}}
					/>
				))}
				{node.children.length === 0 && (
					<strong className="empty-what-msg">Empty group (Ignored and matches everything)</strong>
				)}
			</div>
		</div>
	);
};
