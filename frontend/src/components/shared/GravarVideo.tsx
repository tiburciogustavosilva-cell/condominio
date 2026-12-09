import { useEffect, useRef, useState } from "react";
import { Circle, Square, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GuiaVideoEncomenda, PASSOS } from "@/components/shared/GuiaVideoEncomenda";

const MAX_SEGUNDOS = 20;
const MAX_BYTES = 8 * 1024 * 1024; // mesmo limite do backend (utils/video.js)

/**
 * Grava o vídeo da encomenda dentro do app: 720p, bitrate baixo e no máximo 20s
 * (~3 MB), pra caber no banco. Entrega um data URL (mp4 no iOS, webm/mp4 no resto).
 */
export function GravarVideo({
  valor,
  onVideo,
}: {
  valor: string;
  onVideo: (dataUrl: string) => void;
}) {
  const aoVivo = useRef<HTMLVideoElement>(null);
  const gravador = useRef<MediaRecorder | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [restante, setRestante] = useState<number | null>(null); // null = não está gravando
  const montado = useRef(true);

  // Fechou o modal no meio: descarta a gravação parcial (não vira o vídeo do formulário).
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      const rec = gravador.current;
      if (rec) {
        rec.ondataavailable = null;
        rec.onstop = null;
        if (rec.state !== "inactive") rec.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (aoVivo.current) aoVivo.current.srcObject = stream;
    return () => stream?.getTracks().forEach((t) => t.stop()); // desliga a câmera
  }, [stream]);

  useEffect(() => {
    if (restante === null) return;
    if (restante <= 0) return gravador.current?.stop();
    const t = setTimeout(() => setRestante((r) => (r === null ? null : r - 1)), 1000);
    return () => clearTimeout(t);
  }, [restante]);

  // Legenda acompanha o tempo gravado; antes de gravar, mostra o primeiro passo.
  const decorrido = restante === null ? 0 : MAX_SEGUNDOS - restante;
  const legenda = PASSOS.find((p) => decorrido < p.ate) ?? PASSOS[PASSOS.length - 1];

  async function abrirCamera() {
    try {
      const novo = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      // modal fechado enquanto o navegador pedia permissão: não deixa a câmera ligada
      if (!montado.current) return novo.getTracks().forEach((t) => t.stop());
      setStream(novo);
    } catch {
      toast.error("Não foi possível abrir a câmera — permita o acesso (o app precisa estar em HTTPS)");
    }
  }

  function gravar() {
    if (!stream) return;
    let rec: MediaRecorder;
    try {
      const mimeType = ["video/mp4", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_200_000 });
    } catch {
      toast.error("Este navegador não grava vídeo — use o Chrome ou o Safari atualizado");
      return;
    }
    const partes: Blob[] = [];
    rec.ondataavailable = (e) => partes.push(e.data);
    rec.onstop = () => {
      gravador.current = null;
      setRestante(null);
      setStream(null);
      // sem ";codecs=...": o backend só precisa do tipo
      const blob = new Blob(partes, { type: rec.mimeType.split(";")[0] });
      if (!blob.size) {
        toast.error("A gravação falhou — grave de novo");
        return;
      }
      if (blob.size > MAX_BYTES) {
        toast.error("Vídeo grande demais (máx. 8 MB) — grave de novo, mais curto");
        return;
      }
      const leitor = new FileReader();
      leitor.onload = () => onVideo(leitor.result as string);
      leitor.readAsDataURL(blob);
    };
    rec.start();
    gravador.current = rec;
    setRestante(MAX_SEGUNDOS);
  }

  return (
    <div className="space-y-3">
      {!stream && !valor && <GuiaVideoEncomenda />}
      {stream ? (
        <div className="relative">
          <video
            ref={aoVivo}
            autoPlay
            muted
            playsInline
            className="aspect-video w-full rounded-md bg-black object-cover"
          />
          {restante !== null && (
            <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-0.5 text-xs font-medium text-white">
              ● REC {restante}s
            </span>
          )}
          <div
            aria-live="polite"
            className="absolute inset-x-0 bottom-0 rounded-b-md bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-6 text-white"
          >
            <p className="text-sm font-semibold">{legenda.titulo}</p>
            <p className="text-xs text-white/85">{legenda.texto}</p>
          </div>
        </div>
      ) : (
        valor && (
          <video src={valor} controls playsInline className="aspect-video w-full rounded-md bg-black" />
        )
      )}
      <div className="flex gap-2">
        {!stream && (
          <Button type="button" variant="outline" onClick={abrirCamera}>
            <Video className="h-4 w-4" /> {valor ? "Gravar de novo" : "Abrir câmera"}
          </Button>
        )}
        {stream && restante === null && (
          <Button type="button" variant="brand" onClick={gravar}>
            <Circle className="h-4 w-4" /> Gravar
          </Button>
        )}
        {restante !== null && (
          <Button type="button" variant="destructive" onClick={() => gravador.current?.stop()}>
            <Square className="h-4 w-4" /> Parar
          </Button>
        )}
      </div>
    </div>
  );
}
