import { useState } from "react";
import type { Course } from "../types";
import { createCourse, updateCourse } from "../api/uniflow";

interface Props {
	orgId: string;
	course: Course | null;
	onSuccess: () => void;
	onCancel: () => void;
}

export default function CourseForm({ orgId, course, onSuccess, onCancel }: Props) {
	const [courseId, setCourseId] = useState(course?.id || "");
	const [title, setTitle] = useState(course?.title || "");
	const [dept, setDept] = useState(course?.dept || "");
	const [code, setCode] = useState(course?.code || "");
	const [error, setError] = useState<string | null>(null);
	const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
	const [submitting, setSubmitting] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setFieldErrors({});
		setSubmitting(true);

		try {
			if (course) {
				await updateCourse(orgId, course.id, { title, dept, code });
			} else {
				await createCourse(orgId, courseId, { title, dept, code });
			}
			onSuccess();
		} catch (err: any) {
			if (err.fields) {
				setFieldErrors(err.fields);
			} else {
				setError(err.message || "Failed to save course");
			}
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<form className="form" onSubmit={handleSubmit}>
			<h3>{course ? "Edit Course" : "Add Course"}</h3>

			{error && <div className="error">{error}</div>}

			<div className="form-group">
				<label htmlFor="courseId">Course ID</label>
				<input
					id="courseId"
					type="text"
					value={courseId}
					onChange={(e) => setCourseId(e.target.value)}
					disabled={!!course}
					required
					placeholder="e.g., cpsc310"
				/>
				{fieldErrors.id && <div className="field-error">{fieldErrors.id}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="title">Title</label>
				<input
					id="title"
					type="text"
					value={title}
					onChange={(e) => setTitle(e.target.value)}
					required
					placeholder="e.g., Introduction to Software Engineering"
				/>
				{fieldErrors.title && <div className="field-error">{fieldErrors.title}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="dept">Department</label>
				<input
					id="dept"
					type="text"
					value={dept}
					onChange={(e) => setDept(e.target.value)}
					required
					placeholder="e.g., Computer Science"
				/>
				{fieldErrors.dept && <div className="field-error">{fieldErrors.dept}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="code">Code</label>
				<input
					id="code"
					type="text"
					value={code}
					onChange={(e) => setCode(e.target.value)}
					required
					placeholder="e.g., 310"
				/>
				{fieldErrors.code && <div className="field-error">{fieldErrors.code}</div>}
			</div>

			<div className="form-actions">
				<button type="submit" className="btn btn-primary" disabled={submitting}>
					{submitting ? "Saving..." : "Save"}
				</button>
				<button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
					Cancel
				</button>
			</div>
		</form>
	);
}
