// Shown the moment a search runs, while courses and weather load.
export default function Loading() {
  return (
    <div className="loading" aria-busy="true" aria-label="Finding courses">
      <span className="sk sk-title" />
      {[0, 1, 2, 3].map((i) => (
        <span className="sk sk-card" key={i} />
      ))}
    </div>
  );
}
