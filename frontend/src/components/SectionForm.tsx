import { useState } from "react";
import type { Section } from "../types";
import { createSection, updateSection } from "../api/uniflow";

interface Props {
	orgId: string;
	courseId: string;
	section: Section | null;
	onSuccess: () => void;
	onCancel: () => void;
}

export default function SectionForm({ orgId, courseId, section, onSuccess, onCancel }: Props) {
	const [sectionId, setSectionId] = useState(section?.id || "");
	const [instructor, setInstructor] = useState(section?.instructor || "");
	const [year, setYear] = useState(section?.year?.toString() || "");
	const [avg, setAvg] = useState(section?.avg?.toString() || "");
	const [pass, setPass] = useState(section?.pass?.toString() || "");
	const [fail, setFail] = useState(section?.fail?.toString() || "");
	const [audit, setAudit] = useState(section?.audit?.toString() || "");
	const [error, setError] = useState<string | null>(null);
	const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
	const [submitting, setSubmitting] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setFieldErrors({});
		setSubmitting(true);

		// Parse numbers
		const yearNum = parseInt(year, 10);
		const avgNum = parseFloat(avg);
		const passNum = parseInt(pass, 10);
		const failNum = parseInt(fail, 10);
		const auditNum = parseInt(audit, 10);

		try {
			const data = {
				instructor,
				year: yearNum,
				avg: avgNum,
				pass: passNum,
				fail: failNum,
				audit: auditNum,
			};

			if (section) {
				await updateSection(orgId, courseId, section.id, data);
			} else {
				await createSection(orgId, courseId, sectionId, data);
			}
			onSuccess();
		} catch (err: any) {
			if (err.fields) {
				setFieldErrors(err.fields);
			} else {
				setError(err.message || "Failed to save section");
			}
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<form className="form" onSubmit={handleSubmit}>
			<h3>{section ? "Edit Section" : "Add Section"}</h3>

			{error && <div className="error">{error}</div>}

			<div className="form-group">
				<label htmlFor="sectionId">Section ID</label>
				<input
					id="sectionId"
					type="text"
					value={sectionId}
					onChange={(e) => setSectionId(e.target.value)}
					disabled={!!section}
					required
					placeholder="e.g., 21w201"
				/>
				{fieldErrors.id && <div className="field-error">{fieldErrors.id}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="instructor">Instructor</label>
				<input
					id="instructor"
					type="text"
					value={instructor}
					onChange={(e) => setInstructor(e.target.value)}
					required
					placeholder="e.g., holmes, reid"
				/>
				{fieldErrors.instructor && <div className="field-error">{fieldErrors.instructor}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="year">Year (1900-2099)</label>
				<input
					id="year"
					type="number"
					value={year}
					onChange={(e) => setYear(e.target.value)}
					required
					min="1900"
					max="2099"
					placeholder="e.g., 2021"
				/>
				{fieldErrors.year && <div className="field-error">{fieldErrors.year}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="avg">Average Grade (0-100)</label>
				<input
					id="avg"
					type="number"
					step="0.1"
					value={avg}
					onChange={(e) => setAvg(e.target.value)}
					required
					min="0"
					max="100"
					placeholder="e.g., 76.4"
				/>
				{fieldErrors.avg && <div className="field-error">{fieldErrors.avg}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="pass">Pass Count</label>
				<input
					id="pass"
					type="number"
					value={pass}
					onChange={(e) => setPass(e.target.value)}
					required
					min="0"
					placeholder="e.g., 167"
				/>
				{fieldErrors.pass && <div className="field-error">{fieldErrors.pass}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="fail">Fail Count</label>
				<input
					id="fail"
					type="number"
					value={fail}
					onChange={(e) => setFail(e.target.value)}
					required
					min="0"
					placeholder="e.g., 3"
				/>
				{fieldErrors.fail && <div className="field-error">{fieldErrors.fail}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="audit">Audit Count</label>
				<input
					id="audit"
					type="number"
					value={audit}
					onChange={(e) => setAudit(e.target.value)}
					required
					min="0"
					placeholder="e.g., 1"
				/>
				{fieldErrors.audit && <div className="field-error">{fieldErrors.audit}</div>}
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
