import { useEffect } from "react";
import Button from "../ui/Button.jsx";
import Feedback from "../ui/Feedback.jsx";
import { useAccessibility } from "../../accessibility/AccessibilityContext.jsx";

const STATUS_MESSAGES = {
  device: "As alterações ficam salvas neste dispositivo.",
  syncing: "Sincronizando suas preferências com a conta...",
  pending: "Alteração aplicada. Salvando na sua conta...",
  saved: "Preferências salvas neste dispositivo e na sua conta.",
  error: "Preferências salvas neste dispositivo; a sincronização com a conta falhou.",
  "device-error": "As alterações estão aplicadas, mas o armazenamento deste dispositivo falhou.",
};

function SelectPreference({ id, label, value, options, onChange }) {
  return (
    <label className="accessibility-control" htmlFor={id}>
      <span>{label}</span>
      <select
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function TogglePreference({ id, label, checked, onChange }) {
  return (
    <label className="accessibility-toggle" htmlFor={id}>
      <input
        checked={checked}
        id={id}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      <span>{label}</span>
    </label>
  );
}

export default function AccessibilityPanel({ onClose }) {
  const {
    preferences,
    syncStatus,
    syncError,
    updatePreferences,
    resetPreferences,
    speechSnapshot,
    startSpeech,
    pauseSpeech,
    resumeSpeech,
    stopSpeech,
  } = useAccessibility();

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      onClose?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function startReading() {
    const content = document.querySelector("main.app-shell, main.auth-layout");
    startSpeech(content?.innerText?.trim());
  }

  function pauseReading() {
    if (speechSnapshot.state === "paused") {
      resumeSpeech();
    } else {
      pauseSpeech();
    }
  }

  return (
    <section
      aria-labelledby="accessibility-title"
      className="panel accessibility-panel"
    >
        <div className="accessibility-heading-actions">
          <Button onClick={onClose} type="button" variant="quiet-light">
            Voltar
          </Button>
          <Button
            aria-label="Fechar acessibilidade"
            className="accessibility-panel-close"
            onClick={onClose}
            type="button"
            variant="quiet-light"
          >
            <span aria-hidden="true">&times;</span>
          </Button>
        </div>
        <div className="section-heading">
          <div>
            <p className="eyebrow">PREFERÊNCIAS DA INTERFACE</p>
            <h1 id="accessibility-title">Acessibilidade</h1>
            <p>Personalize a leitura e a visualização. As mudanças são aplicadas imediatamente.</p>
          </div>
          <span aria-hidden="true" className="heading-icon">◉</span>
        </div>

        <div className="accessibility-settings-grid">
          <fieldset>
            <legend>Leitura e texto</legend>
            <SelectPreference
              id="accessibility-font-size"
              label="Tamanho do texto"
              onChange={(fontSize) => updatePreferences({ fontSize })}
              options={[
                ["default", "Padrão"],
                ["small", "Pequeno"],
                ["medium", "Médio"],
                ["large", "Grande"],
                ["very-large", "Muito grande"],
              ]}
              value={preferences.fontSize}
            />
            <SelectPreference
              id="accessibility-line-spacing"
              label="Espaçamento entre linhas"
              onChange={(lineSpacing) => updatePreferences({ lineSpacing })}
              options={[
                ["normal", "Padrão"],
                ["comfortable", "Confortável"],
                ["wide", "Ampliado"],
              ]}
              value={preferences.lineSpacing}
            />
            <TogglePreference
              checked={preferences.readableFont}
              id="accessibility-readable-font"
              label="Usar tipografia alternativa para facilitar a leitura"
              onChange={(readableFont) => updatePreferences({ readableFont })}
            />
            <TogglePreference
              checked={preferences.underlineLinks}
              id="accessibility-underline-links"
              label="Sublinhar links"
              onChange={(underlineLinks) => updatePreferences({ underlineLinks })}
            />
          </fieldset>

          <fieldset>
            <legend>Cores e contraste</legend>
            <SelectPreference
              id="accessibility-theme"
              label="Tema"
              onChange={(theme) => updatePreferences({ theme })}
              options={[
                ["callmed", "Padrão CallMed"],
                ["light", "Modo claro"],
                ["dark", "Modo escuro"],
              ]}
              value={preferences.theme}
            />
            <SelectPreference
              id="accessibility-contrast"
              label="Contraste"
              onChange={(contrast) => updatePreferences({ contrast })}
              options={[
                ["normal", "Padrão"],
                ["high", "Alto contraste"],
                ["enhanced", "Contraste ampliado"],
              ]}
              value={preferences.contrast}
            />
            <SelectPreference
              id="accessibility-palette"
              label="Paleta de cores"
              onChange={(colorPalette) => updatePreferences({ colorPalette })}
              options={[
                ["standard", "Padrão CallMed"],
                ["colorblind", "Mais acessível para daltonismo"],
              ]}
              value={preferences.colorPalette}
            />
          </fieldset>

          <fieldset>
            <legend>Navegação e visualização</legend>
            <TogglePreference
              checked={preferences.reduceMotion}
              id="accessibility-reduce-motion"
              label="Reduzir animações e movimentos"
              onChange={(reduceMotion) => updatePreferences({ reduceMotion })}
            />
            <p className="accessibility-hint">
              Os controles mantêm suporte a teclado, leitor de tela e foco visível.
            </p>
            <div className="accessibility-speech">
              <strong>Leitura em voz alta</strong>
              <p>Usa a síntese de voz disponível no navegador, sem serviço externo.</p>
              {speechSnapshot.supported ? (
                <div className="accessibility-speech-actions">
                  <Button
                    disabled={
                      speechSnapshot.isStarting ||
                      speechSnapshot.isSpeaking ||
                      speechSnapshot.isPaused
                    }
                    onClick={startReading}
                    type="button"
                  >
                    {speechSnapshot.isStarting
                      ? "Iniciando..."
                      : speechSnapshot.isSpeaking
                        ? "Lendo..."
                        : "Ler esta tela"}
                  </Button>
                  <Button
                    disabled={
                      !speechSnapshot.isSpeaking &&
                      !speechSnapshot.isPaused
                    }
                    onClick={pauseReading}
                    type="button"
                    variant="quiet"
                  >
                    {speechSnapshot.isPaused
                      ? "Retomar"
                      : "Pausar"}
                  </Button>
                  <Button
                    disabled={
                      !speechSnapshot.isSpeaking &&
                      !speechSnapshot.isPaused &&
                      !speechSnapshot.isStarting
                    }
                    onClick={stopSpeech}
                    type="button"
                    variant="quiet"
                  >
                    Desligar leitura
                  </Button>
                </div>
              ) : (
                <p role="status">A leitura em voz alta não está disponível neste navegador.</p>
              )}
              <Feedback>{speechSnapshot.message}</Feedback>
            </div>
          </fieldset>

          <fieldset>
            <legend>Preferências salvas</legend>
            <p aria-live="polite" className="accessibility-status">
              {STATUS_MESSAGES[syncStatus]}
            </p>
            {syncError && <Feedback kind="error">{syncError}</Feedback>}
            <p className="accessibility-hint">
              Sem conexão, as alterações continuam aplicadas e salvas neste dispositivo. A sincronização será tentada novamente quando a conexão voltar.
            </p>
            <Button onClick={resetPreferences} type="button" variant="quiet">
              Restaurar configurações padrão
            </Button>
          </fieldset>
        </div>
    </section>
  );
}
