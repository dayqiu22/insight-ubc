import { useState } from "react";
import CourseForm from "./components/CourseForm";
import CourseList from "./components/CourseList";
import SearchPanel from "./components/SearchPanel";
import SectionForm from "./components/SectionForm";
import SectionList from "./components/SectionList";
import type { Course, DatasetKind, Section } from "./types";
import BulkUploadPanel from "./components/BulkUploadPanel";
import InsightsPanel from "./components/InsightsPanel";

type AppMode = "explorer" | "search" | "insights";
type View = "list" | "add" | "edit";

function App() {
	const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
	const [courseReloadVersion, setCourseReloadVersion] = useState(0);
	const [courseView, setCourseView] = useState<View>("list");
	const [sectionView, setSectionView] = useState<View>("list");
	const [appMode, setAppMode] = useState<AppMode>("explorer");
	const [editingCourse, setEditingCourse] = useState<Course | null>(null);
	const [editingSection, setEditingSection] = useState<Section | null>(null);

	const handleCourseSelect = (courseId: string): void => {
		setSelectedCourse(courseId);
		setSectionView("list");
		setEditingSection(null);
	};

	const handleCourseAdd = (): void => {
		setCourseView("add");
		setEditingCourse(null);
	};

	const handleCourseEdit = (course: Course): void => {
		setCourseView("edit");
		setEditingCourse(course);
	};

	const handleCourseFormCancel = (): void => {
		setCourseView("list");
		setEditingCourse(null);
	};

	const handleCourseFormSuccess = (): void => {
		setCourseView("list");
		setEditingCourse(null);
	};

	const handleCourseDelete = (courseId: string): void => {
		if (selectedCourse === courseId) {
			setSelectedCourse(null);
			setSectionView("list");
			setEditingSection(null);
		}
	};

	const handleSectionAdd = (): void => {
		setSectionView("add");
		setEditingSection(null);
	};

	const handleSectionEdit = (section: Section): void => {
		setSectionView("edit");
		setEditingSection(section);
	};

	const handleSectionFormCancel = (): void => {
		setSectionView("list");
		setEditingSection(null);
	};

	const handleSectionFormSuccess = (): void => {
		setSectionView("list");
		setEditingSection(null);
	};

	const handleUploadCompleted = (kind: DatasetKind): void => {
		if (kind === "course_offerings") {
			setCourseReloadVersion((version) => version + 1);
		}
	};

	return (
		<div className="app">
			<header className="app-header">
				<h1>InsightUBC</h1>
				<div className="tab-nav">
					<button
						type="button"
						className={`btn ${appMode === "explorer" ? "btn-primary" : "btn-secondary"}`}
						onClick={() => setAppMode("explorer")}
					>
						Course Explorer
					</button>
					<button
						type="button"
						className={`btn ${appMode === "search" ? "btn-primary" : "btn-secondary"}`}
						onClick={() => setAppMode("search")}
					>
						Advanced Search
					</button>
					<button
						type="button"
						className={`btn ${appMode === "insights" ? "btn-primary" : "btn-secondary"}`}
						onClick={() => setAppMode("insights")}
					>
						Insights
					</button>
				</div>
			</header>

			<BulkUploadPanel onCompleted={handleUploadCompleted} />

			{appMode === "explorer" ? (
				<div className="app-content">
					<div className="column courses-column">
						<div className="column-header">
							<h2>Courses</h2>
							{courseView === "list" ? (
								<button type="button" className="btn btn-primary" onClick={handleCourseAdd}>
									+ Add New
								</button>
							) : null}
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
							<CourseForm
								course={editingCourse}
								onSuccess={handleCourseFormSuccess}
								onCancel={handleCourseFormCancel}
							/>
						)}
					</div>

					<div className="column sections-column">
						<div className="column-header">
							<h2>Sections</h2>
							{selectedCourse && sectionView === "list" ? (
								<button type="button" className="btn btn-primary" onClick={handleSectionAdd}>
									+ Add New
								</button>
							) : null}
						</div>

						{selectedCourse ? (
							sectionView === "list" ? (
								<SectionList courseId={selectedCourse} onEdit={handleSectionEdit} />
							) : (
								<SectionForm
									courseId={selectedCourse}
									section={editingSection}
									onSuccess={handleSectionFormSuccess}
									onCancel={handleSectionFormCancel}
								/>
							)
						) : (
							<div className="empty-state">Select a course to view sections</div>
						)}
					</div>
				</div>
			) : appMode === "search" ? (
				<SearchPanel />
			) : (
				<InsightsPanel />
			)}
		</div>
	);
}

export default App;
