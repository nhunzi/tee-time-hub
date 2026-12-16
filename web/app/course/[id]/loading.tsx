// Shown the moment a course is tapped, while its weather and details load.
export default function Loading() {
  return (
    <div className="course loading" aria-busy="true" aria-label="Loading course">
      <span className="sk sk-back" />
      <span className="sk sk-title" />
      <span className="sk sk-line" />
      <span className="sk sk-photo" />
      <span className="sk sk-line" />
      <span className="sk sk-line short" />
    </div>
  );
}
