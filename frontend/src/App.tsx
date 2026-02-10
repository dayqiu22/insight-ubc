import { useState, useEffect } from "react";
import type { Organization, Course, Section } from "./types";
import { getOrganizations } from "./api/uniflow";
import OrganizationList from "./components/OrganizationList";
import OrganizationForm from "./components/OrganizationForm";
import CourseList from "./components/CourseList";
import CourseForm from "./components/CourseForm";
import SectionList from "./components/SectionList";
import SectionForm from "./components/SectionForm";

type View = "list" | "add" | "edit";

function App() {
	const [organizations, setOrganizations] = useState<Organization[]>([]);
	const [selectedOrg, setSelectedOrg] = useState<string | null>(null);
	const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const [orgView, setOrgView] = useState<View>("list");
	const [courseView, setCourseView] = useState<View>("list");
	const [sectionView, setSectionView] = useState<View>("list");

	const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
	const [editingCourse, setEditingCourse] = useState<Course | null>(null);
	const [editingSection, setEditingSection] = useState<Section | null>(null);

	// Load organizations on mount
	useEffect(() => {
		loadOrganizations();
	}, []);

	const loadOrganizations = async () => {
		try {
			setLoading(true);
			setError(null);
			const orgs = await getOrganizations();
			setOrganizations(orgs);
		} catch (err: any) {
			setError(err.message || "Failed to load organizations");
		} finally {
			setLoading(false);
		}
	};

	const handleOrgSelect = (orgId: string) => {
		setSelectedOrg(orgId);
		setSelectedCourse(null);
		setCourseView("list");
		setSectionView("list");
	};

	const handleCourseSelect = (courseId: string) => {
		setSelectedCourse(courseId);
		setSectionView("list");
	};

	const handleOrgAdd = () => {
		setOrgView("add");
		setEditingOrg(null);
	};

	const handleOrgEdit = (org: Organization) => {
		setOrgView("edit");
		setEditingOrg(org);
	};

	const handleOrgFormCancel = () => {
		setOrgView("list");
		setEditingOrg(null);
	};

	const handleOrgFormSuccess = () => {
		setOrgView("list");
		setEditingOrg(null);
		loadOrganizations();
	};

	const handleOrgDelete = () => {
		if (selectedOrg) {
			setSelectedOrg(null);
			setSelectedCourse(null);
		}
		loadOrganizations();
	};

	const handleCourseAdd = () => {
		setCourseView("add");
		setEditingCourse(null);
	};

	const handleCourseEdit = (course: Course) => {
		setCourseView("edit");
		setEditingCourse(course);
	};

	const handleCourseFormCancel = () => {
		setCourseView("list");
		setEditingCourse(null);
	};

	const handleCourseFormSuccess = () => {
		setCourseView("list");
		setEditingCourse(null);
	};

	const handleCourseDelete = () => {
		if (selectedCourse) {
			setSelectedCourse(null);
		}
	};

	const handleSectionAdd = () => {
		setSectionView("add");
		setEditingSection(null);
	};

	const handleSectionEdit = (section: Section) => {
		setSectionView("edit");
		setEditingSection(section);
	};

	const handleSectionFormCancel = () => {
		setSectionView("list");
		setEditingSection(null);
	};

	const handleSectionFormSuccess = () => {
		setSectionView("list");
		setEditingSection(null);
	};

	return (
		<div className="app">
			<header className="app-header">
				<h1>UniFlow - University Data Manager</h1>
			</header>

			<div className="app-content">
				<div className="column orgs-column">
					<div className="column-header">
						<h2>Organizations</h2>
						{orgView === "list" && (
							<button className="btn btn-primary" onClick={handleOrgAdd}>
								+ Add New
							</button>
						)}
					</div>

					{loading && <div className="loading">Loading organizations...</div>}
					{error && <div className="error">{error}</div>}

					{!loading && !error && (
						<>
							{orgView === "list" ? (
								<OrganizationList
									organizations={organizations}
									selectedOrg={selectedOrg}
									onSelect={handleOrgSelect}
									onEdit={handleOrgEdit}
									onDelete={handleOrgDelete}
								/>
							) : (
								<OrganizationForm
									organization={editingOrg}
									onSuccess={handleOrgFormSuccess}
									onCancel={handleOrgFormCancel}
								/>
							)}
						</>
					)}
				</div>

				<div className="column courses-column">
					<div className="column-header">
						<h2>Courses</h2>
						{selectedOrg && courseView === "list" && (
							<button className="btn btn-primary" onClick={handleCourseAdd}>
								+ Add New
							</button>
						)}
					</div>

					{selectedOrg ? (
						<>
							{courseView === "list" ? (
								<CourseList
									orgId={selectedOrg}
									selectedCourse={selectedCourse}
									onSelect={handleCourseSelect}
									onEdit={handleCourseEdit}
									onDelete={handleCourseDelete}
								/>
							) : (
								<CourseForm
									orgId={selectedOrg}
									course={editingCourse}
									onSuccess={handleCourseFormSuccess}
									onCancel={handleCourseFormCancel}
								/>
							)}
						</>
					) : (
						<div className="empty-state">Select an organization to view courses</div>
					)}
				</div>

				<div className="column sections-column">
					<div className="column-header">
						<h2>Sections</h2>
						{selectedOrg && selectedCourse && sectionView === "list" && (
							<button className="btn btn-primary" onClick={handleSectionAdd}>
								+ Add New
							</button>
						)}
					</div>

					{selectedOrg && selectedCourse ? (
						<>
							{sectionView === "list" ? (
								<SectionList
									orgId={selectedOrg}
									courseId={selectedCourse}
									onEdit={handleSectionEdit}
									onDelete={() => {}}
								/>
							) : (
								<SectionForm
									orgId={selectedOrg}
									courseId={selectedCourse}
									section={editingSection}
									onSuccess={handleSectionFormSuccess}
									onCancel={handleSectionFormCancel}
								/>
							)}
						</>
					) : (
						<div className="empty-state">Select a course to view sections</div>
					)}
				</div>
			</div>
		</div>
	);
}

export default App;
