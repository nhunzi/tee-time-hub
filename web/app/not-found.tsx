import Link from "next/link";

export default function NotFound() {
  return (
    <div className="prose">
      <h1>Out of bounds</h1>
      <p>That page doesn&apos;t exist. It may be a course we no longer list.</p>
      <p><Link href="/">Find a course</Link></p>
    </div>
  );
}
