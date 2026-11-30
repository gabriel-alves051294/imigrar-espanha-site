
import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Quote, ArrowRight, MapPin, Mail, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Quem está por trás do guia — rosto + história + contato real.
// É o principal fator de confiança para infoproduto: o visitante precisa saber
// QUEM está vendendo antes de digitar o cartão.
const AuthorSection = () => {
  return (
    <section id="autor" className="py-20 bg-muted/30 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-[hsl(var(--spain-red))]/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-[hsl(var(--brazil-green))]/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-5xl mx-auto grid md:grid-cols-[280px_1fr] gap-10 items-center"
        >
          <div className="mx-auto md:mx-0 w-56 md:w-full">
            <picture>
              <source srcSet="/perfil-gabriel.webp" type="image/webp" />
              <img
                src="/perfil-gabriel.png"
                alt="Gabriel Alves, autor do guia Do Brasil para a Espanha"
                width="280"
                height="280"
                loading="lazy"
                className="w-full aspect-square object-cover rounded-3xl shadow-xl ring-4 ring-background"
              />
            </picture>
            <div className="mt-4 space-y-2 text-sm text-muted-foreground">
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" /> Belo Horizonte, MG · Brasil</p>
              <p className="flex items-center gap-2 min-w-0">
                <Mail className="h-4 w-4 shrink-0" />
                <a href="mailto:contato@imigrarparaespanha.com.br" className="hover:text-foreground break-all">contato@imigrarparaespanha.com.br</a>
              </p>
            </div>
          </div>

          <div className="space-y-6 text-center md:text-left">
            <div>
              <p className="text-sm font-bold tracking-wider text-primary uppercase mb-3 flex items-center justify-center md:justify-start gap-2">
                <span className="w-8 h-px bg-primary"></span>
                Quem escreveu este guia
              </p>
              <h2 className="text-4xl md:text-5xl font-extrabold text-foreground">Gabriel Alves</h2>
            </div>

            <div className="space-y-4 text-lg text-muted-foreground leading-[1.8]">
              <p>
                Em 2007, com 12 anos, cheguei à Espanha com a minha família — e vivi na pele o que a desinformação faz: promessas fáceis de agência, dinheiro perdido e um recomeço que não deu certo.
              </p>
              <p>
                Anos depois, decidido a voltar do jeito certo, estudei a fundo a legislação de imigração espanhola e o novo Regulamento (Real Decreto 1155/2024). Este guia é o mapa que eu gostaria de ter tido: <strong className="text-foreground font-semibold">só caminhos legais, com os requisitos oficiais traduzidos em checklists</strong>.
              </p>
              <p className="text-base">
                Sou técnico em TI, não advogado — e por isso o guia é transparente sobre o que é informação prática e o que exige um profissional.
              </p>
            </div>

            <div className="relative py-2">
              <Quote className="absolute -top-2 left-1/2 md:left-0 -translate-x-1/2 md:translate-x-0 w-10 h-10 text-primary/10 rotate-180" />
              <blockquote className="relative z-10 text-2xl md:text-3xl font-medium text-foreground italic leading-snug">
                "Não tem atalho. Mas tem método."
              </blockquote>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start pt-2">
              <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90 group" asChild>
                <a href="#oferta">
                  Ver o guia e o preço
                  <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </a>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/sobre">
                  <BookOpen className="mr-2 w-4 h-4" />
                  Minha história completa
                </Link>
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default AuthorSection;
