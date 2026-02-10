import { useState } from "react";
import type { Organization } from "../types";
import { createOrganization, updateOrganization } from "../api/uniflow";

interface Props {
	organization: Organization | null;
	onSuccess: () => void;
	onCancel: () => void;
}

export default function OrganizationForm({ organization, onSuccess, onCancel }: Props) {
	const [orgId, setOrgId] = useState(organization?.id || "");
	const [name, setName] = useState(organization?.name || "");
	const [error, setError] = useState<string | null>(null);
	const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
	const [submitting, setSubmitting] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setFieldErrors({});
		setSubmitting(true);

		try {
			if (organization) {
				await updateOrganization(organization.id, name);
			} else {
				await createOrganization(orgId, name);
			}
			onSuccess();
		} catch (err: any) {
			if (err.fields) {
				setFieldErrors(err.fields);
			} else {
				setError(err.message || "Failed to save organization");
			}
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<form className="form" onSubmit={handleSubmit}>
			<h3>{organization ? "Edit Organization" : "Add Organization"}</h3>

			{error && <div className="error">{error}</div>}

			<div className="form-group">
				<label htmlFor="orgId">Organization ID</label>
				<input
					id="orgId"
					type="text"
					value={orgId}
					onChange={(e) => setOrgId(e.target.value)}
					disabled={!!organization}
					required
					placeholder="e.g., ubc, sfu, uvic"
				/>
				{fieldErrors.id && <div className="field-error">{fieldErrors.id}</div>}
			</div>

			<div className="form-group">
				<label htmlFor="name">Name</label>
				<input
					id="name"
					type="text"
					value={name}
					onChange={(e) => setName(e.target.value)}
					required
					placeholder="e.g., University of British Columbia"
				/>
				{fieldErrors.name && <div className="field-error">{fieldErrors.name}</div>}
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
