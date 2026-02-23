import { useState, useEffect } from "react";
import type { Course } from "../types";
import { getCourses, deleteCourse } from "../api/uniflow";
import PaginationSelector from "./PaginationSelector";

interface Props {
	selectedCourse: string | null;
	onSelect: (courseId: string) => void;
	onEdit: (course: Course) => void;
	onDelete: (courseId: string) => void;
}

export default function CourseList({ selectedCourse, onSelect, onEdit, onDelete }: Props) {
	const [courses, setCourses] = useState<Course[]>([]);
	const [total, setTotal] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [limit, setLimit] = useState(100);
	const [offset, setOffset] = useState(1);
	const [refreshing, setRefreshing] = useState(false);
	const [range, setRange] = useState("");

	useEffect(() => {
		void loadCourses();
	}, []);

	const loadCourses = async () => {
		try {
			setLoading(true);
			setError(null);
			// use 1 indexed pagination for user friendliness, but the API expects 0 indexed
			const data = await getCourses({ limit, offset: offset - 1 });
			setCourses(data.items);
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

	const handleDelete = async (course: Course, e: React.MouseEvent) => {
		e.stopPropagation();
		if (!confirm(`Delete ${course.title}? This will also delete all sections.`)) {
			return;
		}

		try {
			await deleteCourse(course.id);
			await loadCourses();
			onDelete(course.id);
		} catch (deleteError: any) {
			alert(`Failed to delete course: ${deleteError.message || "Unknown error"}`);
		}
	};

	const handleEdit = (course: Course, e: React.MouseEvent) => {
		e.stopPropagation();
		onEdit(course);
	};

	const handleRefreshPagination = (e: React.FormEvent) => {
		e.preventDefault();
		setRefreshing(true);
		void loadCourses().finally(() => {
			setRefreshing(false);
			if (offset === Math.min(offset + limit - 1, total)) {
				setRange(`${offset}`);
			} else {
				setRange(`${offset}-${Math.min(offset + limit - 1, total)}`);
			}
		});
	};

	if (loading) {
		return <div className="loading">Loading courses...</div>;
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

	if (courses.length === 0) {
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
				<div className="empty-state">{total === 0 ? "No courses yet. Add one to get started!" : "No courses found."}</div>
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

			{courses.map((course) => (
				<div
					key={course.id}
					className={`card ${selectedCourse === course.id ? "selected" : ""}`}
					onClick={() => onSelect(course.id)}
				>
					<div className="card-header">
						<h3>{course.title}</h3>
						<div className="card-actions">
							<button className="btn btn-sm btn-secondary" onClick={(e) => handleEdit(course, e)}>
								Edit
							</button>
							<button className="btn btn-sm btn-danger" onClick={(e) => handleDelete(course, e)}>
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
