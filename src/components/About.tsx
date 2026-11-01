import { useState } from "react";
import { Check, Copy, Layers3, Mail } from "lucide-react";
import { APP_VERSION } from "../version";
import "./about.css";

const SUPPORT_EMAIL = "fagner.lemes@gmail.com";

export default function About() {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copyEmail() {
    setError("");
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
    } catch {
      setCopied(false);
      setError(
        "Não foi possível copiar. Selecione o e-mail acima e copie manualmente.",
      );
    }
  }

  return (
    <section className="about-settings" aria-labelledby="about-heading">
      <h3 id="about-heading">Sobre o programa</h3>
      <div className="about-product">
        <span className="about-mark" aria-hidden="true">
          <Layers3 size={34} />
        </span>
        <div>
          <h4>Deck Studio</h4>
          <p>Seu espaço de comandos</p>
        </div>
        <span className="about-version">Versão {APP_VERSION}</span>
      </div>
      <p className="about-description">
        Aplicativos, pastas e widgets em um painel que você organiza do seu
        jeito.
      </p>
      <div className="about-details">
        <section
          className="about-creator"
          aria-labelledby="about-creator-heading"
        >
          <h4 id="about-creator-heading">Criador</h4>
          <img
            className="about-signature"
            src="/branding/by-fagner-lemes.png"
            alt="By Fagner Lemes"
            width={405}
            height={98}
            draggable={false}
          />
        </section>
        <section
          className="about-support"
          aria-labelledby="about-support-heading"
        >
          <h4 id="about-support-heading">
            <Mail size={18} aria-hidden="true" />
            Contato de suporte
          </h4>
          <p className="about-email">{SUPPORT_EMAIL}</p>
          <button
            type="button"
            className="secondary"
            onClick={() => void copyEmail()}
          >
            {copied ? (
              <Check size={17} aria-hidden="true" />
            ) : (
              <Copy size={17} aria-hidden="true" />
            )}
            {copied ? "E-mail copiado" : "Copiar e-mail"}
          </button>
          <span className="about-copy-status" role="status">
            {copied ? "E-mail copiado para a área de transferência." : ""}
          </span>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
