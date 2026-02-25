import { useCallback, useEffect, useState } from "react";
import { deleteSection, getSections } from "../api/uniflow";
import type { Section } from "../types";
import PaginationSelector from "./PaginationSelector";

type ApiError = {
	message?: string;
	params?: Record<string, string>;
};

interface Props {
	courseId: string;
	onEdit: (section: Section) => void;
}

const DEFAULT_LIMIT = 100;
const DEFAULT_START = 1;
const MIN_LIMIT = 1;
const MAX_LIMIT = 5000;
const MIN_START = 1;

function parsePositiveInteger(input: string): number | null {
	if (!/^\d+$/.test(input)) {
		return null;
	}
	const parsed = Number(input);
	return Number.isInteger(parsed) ? parsed : null;
}

function formatPaginationErrors(params?: Record<string, string>): string | null {
	if (!params) {
		return null;
	}

	const messages: string[] = [];
	if (params.limit) {
		messages.push(`Items per page: ${params.limit}`);
	}
	if (params.offset) {
		messages.push(`Start item: ${params.offset}`);
	}

	if (messages.length === 0) {
		return null;
	}

	return messages.join(" ");
}

export default function SectionList({ courseId, onEdit }: Props) {
	const [sections, setSections] = useState<Section[]>([]);
	const [total, setTotal] = useState(0);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const [limitValue, setLimitValue] = useState(`${DEFAULT_LIMIT}`);
	const [startValue, setStartValue] = useState(`${DEFAULT_START}`);
	const [pagination, setPagination] = useState({ limit: DEFAULT_LIMIT, start: DEFAULT_START });
	const [range, setRange] = useState("");

	const loadSectionsPage = useCallback(
		async (limit: number, start: number): Promise<void> => {
			try {
				setLoading(true);
				setError(null);
				const data = await getSections(courseId, { limit, offset: start - 1 });
				setSections(data.items);
				setTotal(data.total);
				if (start === Math.min(start + limit - 1, data.total)) {
					setRange(`${start}`);
				} else {
					setRange(`${start}-${Math.min(start + limit - 1, data.total)}`);
				}
			} catch (unknownError) {
				const apiError = unknownError as ApiError;
				const paginationMessage = formatPaginationErrors(apiError.params);
				setError(paginationMessage ?? apiError.message ?? "Failed to load sections");
			} finally {
				setLoading(false);
			}
		},
		[courseId]
	);

	useEffect(() => {
		void loadSectionsPage(pagination.limit, pagination.start);
	}, [loadSectionsPage, pagination.limit, pagination.start]);

	const handleRefreshPagination = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
		event.preventDefault();
		setRefreshing(true);
		setError(null);

		const parsedLimit = parsePositiveInteger(limitValue);
		const parsedStart = parsePositiveInteger(startValue);

		if (!parsedLimit || parsedLimit < MIN_LIMIT || parsedLimit > MAX_LIMIT) {
			setError(`Items per page must be an integer between ${MIN_LIMIT} and ${MAX_LIMIT}.`);
			setRefreshing(false);
			return;
		}

		if (!parsedStart || parsedStart < MIN_START) {
			setError(`Start item must be an integer >= ${MIN_START}.`);
			setRefreshing(false);
			return;
		}

		setLimitValue(`${parsedLimit}`);
		setStartValue(`${parsedStart}`);
		setPagination({ limit: parsedLimit, start: parsedStart });
		if (pagination.start === Math.min(pagination.start + pagination.limit - 1, total)) {
			setRange(`${pagination.start}`);
		} else {
			setRange(`${pagination.start}-${Math.min(pagination.start + pagination.limit - 1, total)}`);
		}
		setRefreshing(false);
	};

	const handleDelete = async (section: Section, event: React.MouseEvent): Promise<void> => {
		event.stopPropagation();
		if (!confirm(`Delete section ${section.id}?`)) {
			return;
		}

		try {
			await deleteSection(courseId, section.id);
			await loadSectionsPage(pagination.limit, pagination.start);
		} catch (unknownError) {
			const apiError = unknownError as ApiError;
			alert(`Failed to delete section: ${apiError.message ?? "Unknown error"}`);
		}
	};

	const handleEdit = (section: Section, event: React.MouseEvent): void => {
		event.stopPropagation();
		onEdit(section);
	};

	if (loading) {
		return <div className="loading">Loading sections...</div>;
	}

	const summaryText = `Showing items ${range} of ${total} total sections`;

	if (error) {
		return (
			<div className="list">
				<PaginationSelector
					limitValue={limitValue}
					startValue={startValue}
					refreshing={refreshing}
					onLimitChange={setLimitValue}
					onStartChange={setStartValue}
					onSubmit={handleRefreshPagination}
					limitInputId={`sections-${courseId}-limit`}
					startInputId={`sections-${courseId}-start`}
				/>
				<div className="error">{error}</div>
			</div>
		);
	}

	if (sections.length === 0) {
		return (
			<div className="list">
				<PaginationSelector
					limitValue={limitValue}
					startValue={startValue}
					refreshing={refreshing}
					onLimitChange={setLimitValue}
					onStartChange={setStartValue}
					onSubmit={handleRefreshPagination}
					limitInputId={`sections-${courseId}-limit`}
					startInputId={`sections-${courseId}-start`}
				/>
				<div className="list-summary">{summaryText}</div>
				<div className="empty-state">
					{total === 0 ? "No sections yet. Add one to get started!" : "No sections found in this page."}
				</div>
			</div>
		);
	}

	return (
		<div className="list">
			<PaginationSelector
				limitValue={limitValue}
				startValue={startValue}
				refreshing={refreshing}
				onLimitChange={setLimitValue}
				onStartChange={setStartValue}
				onSubmit={handleRefreshPagination}
				limitInputId={`sections-${courseId}-limit`}
				startInputId={`sections-${courseId}-start`}
			/>
			<div className="list-summary">{summaryText}</div>
			{sections.map((section) => (
				<div key={section.id} className="card">
					<div className="card-header">
						<h3>{section.id}</h3>
						<div className="card-actions">
							<button className="btn btn-sm btn-secondary" onClick={(event) => handleEdit(section, event)}>
								Edit
							</button>
							<button className="btn btn-sm btn-danger" onClick={(event) => handleDelete(section, event)}>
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
