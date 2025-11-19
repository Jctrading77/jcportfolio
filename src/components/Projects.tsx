type Project = {
  title: string;
  description: string;
};

const projects: Project[] = [
  { title: "Dashboard de Portfólio", description: "Monitoramento de ativos e valorização." },
  { title: "Bot de Sinais", description: "Integração com APIs públicas para alertas." },
  { title: "Landing Page Web3", description: "Design minimalista e animações suaves." },
  { title: "CLI de Preços", description: "Ferramenta em Node para cotação rápida." },
];

export default function Projects() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {projects.map((p) => (
        <article
          key={p.title}
          className="rounded-xl border border-neutral-200 bg-white text-neutral-900 p-4 hover:border-neutral-300 transition-colors"
        >
          <h3 className="font-medium mb-1">{p.title}</h3>
          <p className="text-sm text-neutral-400">{p.description}</p>
        </article>
      ))}
    </div>
  );
}