export default function About() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-6 items-start">
      <div className="h-40 w-40 rounded-xl bg-white border border-neutral-300 flex items-center justify-center text-neutral-500">🧑‍💻</div>
      <div>
        <p className="text-neutral-300 leading-relaxed">
          Olá! Sou um entusiasta de tecnologia e cripto. Este é o meu site
          pessoal para gerir e apresentar meu portfólio de criptomoedas,
          projetos e habilidades. Foco em design moderno, desempenho e
          usabilidade, com tema escuro por padrão.
        </p>
      </div>
    </div>
  );
}