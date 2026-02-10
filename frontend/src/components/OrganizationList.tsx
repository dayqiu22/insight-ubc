import type { Organization } from "../types";
import { deleteOrganization } from "../api/uniflow";

interface Props {
	organizations: Organization[];
	selectedOrg: string | null;
	onSelect: (orgId: string) => void;
	onEdit: (org: Organization) => void;
	onDelete: () => void;
}

export default function OrganizationList({ organizations, selectedOrg, onSelect, onEdit, onDelete }: Props) {
	const handleDelete = async (org: Organization, e: React.MouseEvent) => {
		e.stopPropagation();
		if (!confirm(`Delete ${org.name}? This will also delete all courses and sections.`)) {
			return;
		}

		try {
			await deleteOrganization(org.id);
			onDelete();
		} catch (error: any) {
			alert(`Failed to delete organization: ${error.message || "Unknown error"}`);
		}
	};

	const handleEdit = (org: Organization, e: React.MouseEvent) => {
		e.stopPropagation();
		onEdit(org);
	};

	if (organizations.length === 0) {
		return <div className="empty-state">No organizations yet. Add one to get started!</div>;
	}

	return (
		<div className="list">
			{organizations.map((org) => (
				<div
					key={org.id}
					className={`card ${selectedOrg === org.id ? "selected" : ""}`}
					onClick={() => onSelect(org.id)}
				>
					<div className="card-header">
						<h3>{org.name}</h3>
						<div className="card-actions">
							<button className="btn btn-sm btn-secondary" onClick={(e) => handleEdit(org, e)}>
								Edit
							</button>
							<button className="btn btn-sm btn-danger" onClick={(e) => handleDelete(org, e)}>
								Delete
							</button>
						</div>
					</div>
					<div className="card-meta">
						<span className="badge">{org.links.courses.length} courses</span>
					</div>
				</div>
			))}
		</div>
	);
}
