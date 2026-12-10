// Mark C, Hemvist's mark (brand/brand.md): the project as a pale disc with a thin green edge; inside it the person, a
// larger honey round, sits higher and in front, and the agent, a smaller steel round, is tucked behind. Colours come
// from the palette in app.css, so the mark follows light and dark mode.
export default function Mark({ size = 20, title }: { size?: number; title?: string }) {
  return (
    <svg className="mark" viewBox="0 0 24 24" width={size} height={size} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <circle className="disc" cx="12" cy="12" r="10.6" strokeWidth="1.3" />
      <circle className="agent" cx="15.87" cy="14.71" r="3.9" />
      <circle className="person" cx="9.65" cy="10.35" r="5.6" strokeWidth="1.2" />
    </svg>
  );
}
