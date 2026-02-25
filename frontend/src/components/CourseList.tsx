import { useCallback, useEffect, useState } from "react";
import { deleteCourse, getCourses } from "../api/uniflow";
import type { Course } from "../types";
import PaginationSelector from "./PaginationSelector";

type ApiError = {
	message?: string;
	params?: Record<string, string>;
};

interface Props {
	selectedCourse: string | null;
	reloadVersion: number;
	onSelect: (courseId: string) => void;
	onEdit: (course: Course) => void;
	onDelete: (courseId: string) => void;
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

export default function CourseList({ selectedCourse, reloadVersion, onSelect, onEdit, onDelete }: Props) {
	const [courses, setCourses] = useState<Course[]>([]);
	const [total, setTotal] = useState(0);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const [limitValue, setLimitValue] = useState(`${DEFAULT_LIMIT}`);
	const [startValue, setStartValue] = useState(`${DEFAULT_START}`);
	const [pagination, setPagination] = useState({ limit: DEFAULT_LIMIT, start: DEFAULT_START });
	const [range, setRange] = useState("");

	const loadCoursesPage = useCallback(async (limit: number, start: number): Promise<void> => {
		try {
			setLoading(true);
			setError(null);
			const data = await getCourses({ limit, offset: start - 1 });
			setCourses(data.items);
			setTotal(data.total);
			if (start === Math.min(start + limit - 1, data.total)) {
				setRange(`${start}`);
			} else {
				setRange(`${start}-${Math.min(start + limit - 1, data.total)}`);
			}
		} catch (unknownError) {
			const apiError = unknownError as ApiError;
			const paginationMessage = formatPaginationErrors(apiError.params);
			setError(paginationMessage ?? apiError.message ?? "Failed to load courses");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void loadCoursesPage(pagination.limit, pagination.start);
	}, [loadCoursesPage, pagination.limit, pagination.start, reloadVersion]);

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

	const handleDelete = async (course: Course, event: React.MouseEvent): Promise<void> => {
		event.stopPropagation();
		if (!confirm(`Delete ${course.title}? This will also delete all sections.`)) {
			return;
		}

		try {
			await deleteCourse(course.id);
			await loadCoursesPage(pagination.limit, pagination.start);
			onDelete(course.id);
		} catch (unknownError) {
			const apiError = unknownError as ApiError;
			alert(`Failed to delete course: ${apiError.message ?? "Unknown error"}`);
		}
	};

	const handleEdit = (course: Course, event: React.MouseEvent): void => {
		event.stopPropagation();
		onEdit(course);
	};

	if (loading) {
		return <div className="loading">Loading courses...</div>;
	}

	const summaryText = `Showing items ${range} of ${total} total courses`;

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
					limitInputId="courses-limit"
					startInputId="courses-start"
				/>
				<div className="error">{error}</div>
			</div>
		);
	}

	if (courses.length === 0) {
		return (
			<div className="list">
				<PaginationSelector
					limitValue={limitValue}
					startValue={startValue}
					refreshing={refreshing}
					onLimitChange={setLimitValue}
					onStartChange={setStartValue}
					onSubmit={handleRefreshPagination}
					limitInputId="courses-limit"
					startInputId="courses-start"
				/>
				<div className="list-summary">{summaryText}</div>
				<div className="empty-state">
					{total === 0 ? "No courses yet. Add one to get started!" : "No courses found in this page."}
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
				limitInputId="courses-limit"
				startInputId="courses-start"
			/>
			<div className="list-summary">{summaryText}</div>
			{courses.map((course) => (
				<div
					key={course.id}
					className={`card ${selectedCourse === course.id ? "selected" : ""}`}
					onClick={() => onSelect(course.id)}
				>
					<div className="card-header">
						<h3>{course.title}</h3>
						<div className="card-actions">
							<button className="btn btn-sm btn-secondary" onClick={(event) => handleEdit(course, event)}>
								Edit
							</button>
							<button className="btn btn-sm btn-danger" onClick={(event) => handleDelete(course, event)}>
								Delete
							</button>
						</div>
					</div>
					<div className="card-meta">
						<span className="badge">{course.dept}</span>
						<span className="badge">{course.code}</span>
						<span className="badge">{course.id}</span>
					</div>
				</div>
			))}
		</div>
	);
}
