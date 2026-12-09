import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Sun, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Pose = { rotateX: number; rotateY: number; scale: number };

/** `ate`: segundo da gravação em que o passo termina (legenda ao vivo no GravarVideo). */
export const PASSOS: { titulo: string; texto: string; ate: number; pose: Pose; gira?: boolean }[] = [
  {
    titulo: "Etiqueta em close",
    texto: "Comece pela etiqueta e segure 2 a 3s, com nome, unidade e código legíveis.",
    ate: 4,
    pose: { rotateX: -6, rotateY: -8, scale: 1.5 },
  },
  {
    titulo: "Todos os lados",
    texto: "Gire a caixa devagar, mostrando cada lado.",
    ate: 12,
    pose: { rotateX: -18, rotateY: 0, scale: 1 },
    gira: true,
  },
  {
    titulo: "Lacre e avarias",
    texto: "Mostre a fita do lacre e qualquer amassado, rasgo ou parte molhada.",
    ate: 17,
    pose: { rotateX: -52, rotateY: -38, scale: 1.1 },
  },
  {
    titulo: "Firme e com luz",
    texto: "Lugar claro, celular parado. O vídeo tem no máximo 20s.",
    ate: 20,
    pose: { rotateX: -16, rotateY: -32, scale: 0.95 },
  },
];

const INTERVALO_MS = 4500;
const LADO = 96; // px, aresta da caixa
const MEIO = LADO / 2;

/** Carrossel que ensina como filmar a encomenda, com uma caixa 3D em CSS. */
export function GuiaVideoEncomenda() {
  const reduzir = useReducedMotion();
  const [passo, setPasso] = useState(0);
  const [pausado, setPausado] = useState(false);
  const atual = PASSOS[passo];

  useEffect(() => {
    if (pausado || reduzir) return;
    const t = setTimeout(() => setPasso((p) => (p + 1) % PASSOS.length), INTERVALO_MS);
    return () => clearTimeout(t);
  }, [passo, pausado, reduzir]);

  function ir(p: number) {
    setPausado(true); // quem navega lê no próprio ritmo
    setPasso((p + PASSOS.length) % PASSOS.length);
  }

  const mola = { type: "spring", stiffness: 90, damping: 18 } as const;

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Como gravar o vídeo da encomenda"
      className="overflow-hidden rounded-lg border border-border bg-card"
    >
      <div
        className="relative grid h-44 place-items-center bg-muted/60"
        style={{ perspective: 700 }}
      >
        <motion.div
          className="relative"
          style={{ width: LADO, height: LADO, transformStyle: "preserve-3d" }}
          initial={false}
          animate={
            atual.gira && !reduzir
              ? { rotateX: atual.pose.rotateX, rotateY: [0, 360], scale: 1 }
              : reduzir && atual.gira
                ? { ...atual.pose, rotateY: -40 }
                : atual.pose
          }
          transition={
            reduzir
              ? { duration: 0 }
              : atual.gira
                ? { rotateY: { duration: 5, ease: "linear", repeat: Infinity }, default: mola }
                : mola
          }
        >
          <Face style={{ transform: `translateZ(${MEIO}px)` }}>
            <Etiqueta />
          </Face>
          <Face style={{ transform: `rotateY(180deg) translateZ(${MEIO}px)` }} />
          <Face style={{ transform: `rotateY(90deg) translateZ(${MEIO}px)` }}>
            <Amassado destaque={passo === 2} reduzir={!!reduzir} />
          </Face>
          <Face style={{ transform: `rotateY(-90deg) translateZ(${MEIO}px)` }} />
          <Face style={{ transform: `rotateX(90deg) translateZ(${MEIO}px)` }} topo>
            <Lacre destaque={passo === 2} />
          </Face>
          <Face style={{ transform: `rotateX(-90deg) translateZ(${MEIO}px)` }} />
        </motion.div>

        <AnimatePresence>
          {passo === 0 && <Visor key="visor" />}
          {passo === 3 && (
            <motion.div
              key="luz"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0"
            >
              <Sun className="absolute right-4 top-3 h-6 w-6 text-warning" strokeWidth={1.75} />
              <span className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-background/90 px-2.5 py-0.5 text-xs font-medium text-foreground shadow-sm">
                <Timer className="h-3.5 w-3.5" /> até 20s
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-start gap-2 p-3">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          onClick={() => ir(passo - 1)}
          aria-label="Passo anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="min-h-[3.25rem] flex-1 text-center" aria-live={pausado ? "polite" : "off"}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={passo}
              initial={reduzir ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduzir ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <p className="text-sm font-semibold text-foreground">{atual.titulo}</p>
              <p className="text-sm text-muted-foreground">{atual.texto}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          onClick={() => ir(passo + 1)}
          aria-label="Próximo passo"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex justify-center gap-1.5 pb-3">
        {PASSOS.map((p, i) => (
          <button
            key={p.titulo}
            type="button"
            onClick={() => ir(i)}
            aria-label={`Passo ${i + 1}: ${p.titulo}`}
            aria-current={i === passo ? "step" : undefined}
            className={cn(
              "h-1.5 rounded-full transition-[width,background-color] duration-300",
              i === passo ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60",
            )}
          />
        ))}
      </div>
    </section>
  );
}

/** Uma face da caixa de papelão. */
function Face({ style, topo, children }: { style: CSSProperties; topo?: boolean; children?: ReactNode }) {
  return (
    <div
      className={cn(
        "absolute inset-0 border border-amber-700/40",
        topo ? "bg-amber-200" : "bg-amber-300",
      )}
      style={{ ...style, backfaceVisibility: "hidden" }}
    >
      {children}
    </div>
  );
}

function Etiqueta() {
  return (
    <div className="absolute inset-x-3 top-4 rounded-[2px] bg-white p-1.5 shadow-sm">
      <p className="text-[6px] font-bold leading-tight text-zinc-900">BL A · AP 302</p>
      <div className="mt-1 h-[3px] w-4/5 rounded-full bg-zinc-300" />
      <div className="mt-0.5 h-[3px] w-3/5 rounded-full bg-zinc-300" />
      <div className="mt-1.5 h-4 bg-[repeating-linear-gradient(90deg,#27272a_0_1px,transparent_1px_2px,#27272a_2px_4px,transparent_4px_5px)]" />
    </div>
  );
}

/** Fita do lacre cruzando a tampa. */
function Lacre({ destaque }: { destaque: boolean }) {
  return (
    <div
      className={cn(
        "absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 transition-colors duration-300",
        destaque ? "bg-primary/70" : "bg-amber-600/45",
      )}
    />
  );
}

/** Amassado numa lateral; pulsa no passo de avarias. */
function Amassado({ destaque, reduzir }: { destaque: boolean; reduzir: boolean }) {
  return (
    <>
      <div className="absolute right-3 top-5 h-7 w-9 rounded-[45%] bg-[radial-gradient(ellipse_at_center,rgba(120,53,15,0.55),transparent_70%)]" />
      {destaque && (
        <motion.div
          className="absolute right-1 top-3 h-11 w-[3.25rem] rounded-full border-2 border-destructive"
          animate={reduzir ? undefined : { scale: [1, 1.15, 1], opacity: [1, 0.5, 1] }}
          transition={{ duration: 1.4, repeat: Infinity }}
        />
      )}
    </>
  );
}

/** Cantos de visor de câmera enquadrando a etiqueta. */
function Visor() {
  const canto = "absolute h-5 w-5 border-foreground/70";
  // posição num div comum: o framer-motion sobrescreve o transform (e o translate do Tailwind)
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <motion.div
        initial={{ opacity: 0, scale: 1.1 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        className="relative h-32 w-32"
      >
        <span className={cn(canto, "left-0 top-0 rounded-tl-md border-l-2 border-t-2")} />
        <span className={cn(canto, "right-0 top-0 rounded-tr-md border-r-2 border-t-2")} />
        <span className={cn(canto, "bottom-0 left-0 rounded-bl-md border-b-2 border-l-2")} />
        <span className={cn(canto, "bottom-0 right-0 rounded-br-md border-b-2 border-r-2")} />
      </motion.div>
    </div>
  );
}
