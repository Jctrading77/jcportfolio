import Navbar from "../components/Navbar";
import Section from "../components/Section";
import About from "../components/About";
import Projects from "../components/Projects";
import Skills from "../components/Skills";
import CryptoPortfolio from "../components/CryptoPortfolio";
import ContactForm from "../components/ContactForm";
// Botões nesta página usam <a> com estilos para evitar passar handlers em Server Components.

export default function Home() {
  return (
    <main>
      <Navbar />
      <Section>
        <div className="mx-auto max-w-5xl px-4 pt-12 pb-6 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
            Profissional, prático e intuitivo para seu portfólio cripto
          </h1>
          <p className="mt-4 text-neutral-300">
            Importe saldos de diferentes redes, veja preços em tempo real e
            tome decisões com uma interface clara e confiável.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <a href="#cripto" className="inline-flex items-center rounded-md text-sm px-4 py-2 transition-colors border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100">
              Ver Portfólio
            </a>
            <a href="#contato" className="inline-flex items-center rounded-md text-sm px-4 py-2 transition-colors border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100">
              Falar com a gente
            </a>
          </div>
        </div>
      </Section>

      <Section id="sobre" title="Sobre Mim">
        <About />
      </Section>

      <Section id="projetos" title="Projetos">
        <Projects />
      </Section>

      <Section id="habilidades" title="Habilidades & Tecnologias">
        <Skills />
      </Section>

      <Section id="cripto" title="Portfólio de Cripto">
        <CryptoPortfolio />
      </Section>

      <Section id="contato" title="Contato">
        <ContactForm />
      </Section>

      <footer className="mx-auto max-w-5xl px-4 pb-10 text-sm text-neutral-500">
        © {new Date().getFullYear()} JC Portfolio
      </footer>
    </main>
  );
}
