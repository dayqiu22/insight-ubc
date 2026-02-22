import { useState, useEffect } from "react";
import type { Course } from "../types";
import { getCourses, deleteCourse } from "../api/uniflow";

interface Props {
	selectedCourse: string | null;
	reloadVersion: number;
	onSelect: (courseId: string) => void;
	onEdit: (course: Course) => void;
	onDelete: (courseId: string) => void;
}

export default function CourseList({ selectedCourse, reloadVersion, onSelect, onEdit, onDelete }: Props) {
	const [courses, setCourses] = useState<Course[]>([]);
	const [total, setTotal] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		void loadCourses();
	}, [reloadVersion]);

	const loadCourses = async () => {
		try {
			setLoading(true);
			setError(null);
			const data = await getCourses();
			setCourses(data.items);
			setTotal(data.total);
		} catch (err: any) {
			setError(err.message || "Failed to load courses");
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

	if (loading) {
		return <div className="loading">Loading courses...</div>;
	}

	if (error) {
		return <div className="error">{error}</div>;
	}

	if (courses.length === 0) {
		return <div className="empty-state">No courses yet. Add one to get started!</div>;
	}

	return (
		<div className="list">
			<div className="list-summary">
				Showing {courses.length} of {total} courses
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
