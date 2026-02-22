import { useState } from "react";
import type { Course, Section } from "./types";
import CourseList from "./components/CourseList";
import CourseForm from "./components/CourseForm";
import SectionList from "./components/SectionList";
import SectionForm from "./components/SectionForm";
import BulkUploadPanel from "./components/BulkUploadPanel";

type View = "list" | "add" | "edit";

function App() {
	const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
	const [courseReloadVersion, setCourseReloadVersion] = useState(0);

	const [courseView, setCourseView] = useState<View>("list");
	const [sectionView, setSectionView] = useState<View>("list");

	const [editingCourse, setEditingCourse] = useState<Course | null>(null);
	const [editingSection, setEditingSection] = useState<Section | null>(null);

	const handleCourseSelect = (courseId: string) => {
		setSelectedCourse(courseId);
		setSectionView("list");
		setEditingSection(null);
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

	const handleCourseDelete = (courseId: string) => {
		if (selectedCourse === courseId) {
			setSelectedCourse(null);
			setSectionView("list");
			setEditingSection(null);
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

	const handleUploadCompleted = () => {
		setCourseReloadVersion((version) => version + 1);
	};

	return (
		<div className="app">
			<header className="app-header">
				<h1>InsightUBC - Course Explorer</h1>
			</header>

			<BulkUploadPanel onCompleted={handleUploadCompleted} />

			<div className="app-content">
				<div className="column courses-column">
					<div className="column-header">
						<h2>Courses</h2>
						{courseView === "list" && (
							<button className="btn btn-primary" onClick={handleCourseAdd}>
								+ Add New
							</button>
						)}
					</div>

					{courseView === "list" ? (
						<CourseList
							selectedCourse={selectedCourse}
							reloadVersion={courseReloadVersion}
							onSelect={handleCourseSelect}
							onEdit={handleCourseEdit}
							onDelete={handleCourseDelete}
						/>
					) : (
						<CourseForm course={editingCourse} onSuccess={handleCourseFormSuccess} onCancel={handleCourseFormCancel} />
					)}
				</div>

				<div className="column sections-column">
					<div className="column-header">
						<h2>Sections</h2>
						{selectedCourse && sectionView === "list" && (
							<button className="btn btn-primary" onClick={handleSectionAdd}>
								+ Add New
							</button>
						)}
					</div>

					{selectedCourse ? (
						<>
							{sectionView === "list" ? (
								<SectionList courseId={selectedCourse} onEdit={handleSectionEdit} />
							) : (
								<SectionForm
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
