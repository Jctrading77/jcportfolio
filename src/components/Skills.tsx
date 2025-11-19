const skills = [
  "Next.js",
  "TypeScript",
  "Tailwind CSS",
  "Framer Motion",
  "APIs REST",
  "Node.js",
  "Web3 (conceitos)",
];

export default function Skills() {
  return (
    <div className="flex flex-wrap gap-3">
      {skills.map((s) => (
        <span
          key={s}
          className="inline-flex items-center rounded-full border border-neutral-300 bg-white px-3 py-1 text-sm text-neutral-700"
        >
          {s}
        </span>
      ))}
    </div>
  );
}