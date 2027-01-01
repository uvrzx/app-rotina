import '@fontsource-variable/dm-sans';
import '@fontsource/allura/latin-400.css';
import './styles/base.css';
import './styles/shell.css';
import './styles/features.css';
import './styles/sports.css';
import './styles/setup.css';
import './styles/treino.css';
import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Setup } from './features/inicio/Setup';
import { applyTheme, useRoute } from './core/hooks';
import { exportState, isBlank, loadStore, useStore } from './core/store';
import { toast } from './ui/overlay';

function report(error: unknown): void {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(detail);
  void window.rotina?.reportError(detail);
}

function Failure({ message, canExport }: { message: string; canExport: boolean }) {
  return (
    <main className="failure">
      <h1>O Rotina não conseguiu abrir esta tela</h1>
      <p>Seus dados continuam salvos. {message}</p>
      <div>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>Tentar de novo</button>
        {canExport && <button type="button" className="btn btn-ghost" onClick={exportState}>Exportar meus dados</button>}
        {window.rotina && <button type="button" className="btn btn-ghost" onClick={() => void window.rotina?.openDataFolder()}>Abrir pasta dos dados</button>}
      </div>
    </main>
  );
}

class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
  override state = { message: null };
  static getDerivedStateFromError = (error: unknown) => ({ message: error instanceof Error ? error.message : 'Erro desconhecido.' });
  override componentDidCatch(error: unknown) { report(error); }
  override render() {
    return this.state.message === null ? this.props.children : <Failure message={this.state.message} canExport />;
  }
}

/** Quem ainda não tem dados começa pelo questionário. Ele também abre pelos Ajustes. */
function Root() {
  useStore();
  return useRoute().area === 'boas-vindas' || isBlank() ? <Setup /> : <App />;
}

window.addEventListener('error', (event) => report(event.error ?? event.message));
window.addEventListener('unhandledrejection', (event) => report(event.reason));
applyTheme();
// Sem este aviso ao lado do logo, a janela de teste passaria pelo programa de verdade, e o que se anota nela se perde.
void window.rotina?.getSettings().then(({ trial }) => document.documentElement.toggleAttribute('data-trial', trial));

const root = createRoot(document.getElementById('root') as HTMLElement);
loadStore((error) => {
  report(error);
  toast('Não foi possível salvar a última alteração. Verifique o espaço em disco.', { tone: 'error' });
}).then((warning) => {
  root.render(<StrictMode><Boundary><Root /></Boundary></StrictMode>);
  if (warning) toast(warning, { tone: 'error' });
}).catch((error: unknown) => {
  report(error);
  root.render(<Failure message={error instanceof Error ? error.message : 'O arquivo de dados não pôde ser lido.'} canExport={false} />);
});

if (!window.rotina && 'serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(report);
}
