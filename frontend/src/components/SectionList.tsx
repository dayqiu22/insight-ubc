import { useState, useEffect } from "react";
import type { Section } from "../types";
import { getSections, deleteSection } from "../api/uniflow";
import PaginationSelector from "./PaginationSelector";

interface Props {
	courseId: string;
	onEdit: (section: Section) => void;
}

export default function SectionList({ courseId, onEdit }: Props) {
	const [sections, setSections] = useState<Section[]>([]);
	const [total, setTotal] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [limit, setLimit] = useState(100);
	const [offset, setOffset] = useState(1);
	const [refreshing, setRefreshing] = useState(false);
	const [range, setRange] = useState("");

	useEffect(() => {
		void loadSections();
	}, [courseId]);

	const loadSections = async () => {
		try {
			setLoading(true);
			setError(null);
			// use 1 indexed pagination for user friendliness, but the API expects 0 indexed
			const data = await getSections(courseId, { limit, offset: offset - 1 });
			setSections(data.items);
			setTotal(data.total);
			if (offset === Math.min(offset + limit - 1, data.total)) {
				setRange(`${offset}`);
			} else {
				setRange(`${offset}-${Math.min(offset + limit - 1, data.total)}`);
			}
		} catch (err: any) {
			let errorDisplay = "Failed to load sections";
			if (err.params) {
				errorDisplay = ""
				if (err.params.limit) {
					errorDisplay += `Items per page: ${err.params.limit}\n`;
				}
				if (err.params.offset) {
					const humanizedOffsetError = (err.params.offset).slice(0, -1) + (Number((err.params.offset).slice(-1)) + 1);
					errorDisplay += `Start at item #: ${humanizedOffsetError}\n`;
				}
			} else if (err.message) {
				errorDisplay = `${err.message}`;
			}
			setError(errorDisplay);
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

	const handleRefreshPagination = (e: React.FormEvent) => {
		e.preventDefault();
		setRefreshing(true);
		void loadSections().finally(() => {
			setRefreshing(false)
			if (offset === Math.min(offset + limit - 1, total)) {
				setRange(`${offset}`);
			} else {
				setRange(`${offset}-${Math.min(offset + limit - 1, total)}`);
			}
		});
	};

	if (loading) {
		return <div className="loading">Loading sections...</div>;
	}

	if (error) {
		return (
			<div className="list">
				<PaginationSelector
					limit={limit}
					offset={offset}
					refreshing={refreshing}
					onLimitChange={(l) => setLimit(l)}
					onOffsetChange={(o) => setOffset(o)}
					onSubmit={handleRefreshPagination}
				/>
				<div className="error">{error}</div>
			</div>
		);
	}

	if (sections.length === 0) {
		return (
			<div className="list">
				<PaginationSelector
					limit={limit}
					offset={offset}
					refreshing={refreshing}
					onLimitChange={(l) => setLimit(l)}
					onOffsetChange={(o) => setOffset(o)}
					onSubmit={handleRefreshPagination}
				/>
				<div className="empty-state">{total === 0 ? "No sections yet. Add one to get started!" : "No sections found."}</div>
			</div>
		);
	}

	return (
		<div className="list">
			<PaginationSelector
				limit={limit}
				offset={offset}
				refreshing={refreshing}
				onLimitChange={(l) => setLimit(l)}
				onOffsetChange={(o) => setOffset(o)}
				onSubmit={handleRefreshPagination}
			/>

			<div className="list-summary">
				Showing items {range} of {total}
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
