import MarkdownContent from './MarkdownContent'
import CourseCover from './CourseCover'
export default function CourseCard({ course, children, heading = 'h3', titleAction }) {
 const Heading = heading
 return <article className="studio-course published-course-card nested-squircle"><CourseCover course={course}/><div className="course-card-heading"><Heading className="course-card-title">{course.title}</Heading>{titleAction}</div>{course.description && <MarkdownContent className="course-card-description">{course.description}</MarkdownContent>}<div className="course-card-actions">{children}</div></article>
}
