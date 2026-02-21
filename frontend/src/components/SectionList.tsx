import { useState, useEffect } from "react";
import type { Section } from "../types";
import { getSections, deleteSection } from "../api/uniflow";

interface Props {
	courseId: string;
	onEdit: (section: Section) => void;
}

export default function SectionList({ courseId, onEdit }: Props) {
	const [sections, setSections] = useState<Section[]>([]);
	const [total, setTotal] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		void loadSections();
	}, [courseId]);

	const loadSections = async () => {
		try {
			setLoading(true);
			setError(null);
			const data = await getSections(courseId);
			setSections(data.items);
			setTotal(data.total);
		} catch (err: any) {
			setError(err.message || "Failed to load sections");
		} finally {
			setLoading(false);
		}
	};

	const handleDelete = async (section: Section, e: React.MouseEvent) => {
		e.stopPropagation();
		if (!confirm(`Delete section ${section.id}?`)) {
			return;
		}

		try {
			await deleteSection(courseId, section.id);
			await loadSections();
		} catch (deleteError: any) {
			alert(`Failed to delete section: ${deleteError.message || "Unknown error"}`);
		}
	};

	const handleEdit = (section: Section, e: React.MouseEvent) => {
		e.stopPropagation();
		onEdit(section);
	};

	if (loading) {
		return <div className="loading">Loading sections...</div>;
	}

	if (error) {
		return <div className="error">{error}</div>;
	}

	if (sections.length === 0) {
		return <div className="empty-state">No sections yet. Add one to get started!</div>;
	}

	return (
		<div className="list">
			<div className="list-summary">
				Showing {sections.length} of {total} sections
			</div>
			{sections.map((section) => (
				<div key={section.id} className="card">
					<div className="card-header">
						<h3>{section.id}</h3>
						<div className="card-actions">
							<button className="btn btn-sm btn-secondary" onClick={(e) => handleEdit(section, e)}>
								Edit
							</button>
							<button className="btn btn-sm btn-danger" onClick={(e) => handleDelete(section, e)}>
								Delete
							</button>
						</div>
					</div>
					<div className="card-body">
						<p>
							<strong>Instructor:</strong> {section.instructor}
						</p>
						<p>
							<strong>Year:</strong> {section.year}
						</p>
						<p>
							<strong>Average:</strong> {section.avg.toFixed(1)}%
						</p>
						<div className="section-stats">
							<span className="stat">
								<span className="stat-label">Pass:</span> {section.pass}
							</span>
							<span className="stat">
								<span className="stat-label">Fail:</span> {section.fail}
							</span>
							<span className="stat">
								<span className="stat-label">Audit:</span> {section.audit}
							</span>
						</div>
					</div>
				</div>
			))}
		</div>
	);
}
