import { Download, FolderOpen, ListChecks, Monitor, Moon, Sun, Upload, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Bridge, ThemeChoice } from '../../../shared/bridge';
import { applyTheme, go, themeChoice } from '../core/hooks';
import { clampLead } from '../core/state';
import { exportState, importState, update, useStore } from '../core/store';
import { Button, closeDialog, Dialog, Input, Segmented, Toggle } from '../ui/kit';
import { toast } from '../ui/overlay';

function Row({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) {
  return <div className="setting"><div><b>{title}</b>{hint && <p>{hint}</p>}</div>{children && <div className="setting-control">{children}</div>}</div>;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Algo deu errado.');

export function SettingsDialog() {
  const { notif, nome } = useStore();
  const [theme, setTheme] = useState(themeChoice);
  const [program, setProgram] = useState<Awaited<ReturnType<Bridge['getSettings']>> | null>(null);
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'denied'));
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { void window.rotina?.getSettings().then(setProgram); }, []);

  const saveProgram = async (patch: { openAtLogin?: boolean; closeToTray?: boolean }) => {
    if (!program) return;
    const next = { ...program, ...patch };
    try {
      await window.rotina?.setSettings({ openAtLogin: next.openAtLogin, closeToTray: next.closeToTray });
      setProgram(next);
    } catch (error) {
      toast(`Não foi possível mudar: ${messageOf(error)}`, { tone: 'error' });
    }
  };
  const onImport = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      await importState(chosen);
      toast('Backup importado. Ctrl+Z volta aos dados anteriores.');
    } catch (error) {
      toast(messageOf(error), { tone: 'error' });
    }
  };

  return (
    <Dialog title="Ajustes" className="dialog-wide">
      <Row title="Seu nome" hint="Aparece na saudação de Hoje.">
        <Input className="input-small input-name" aria-label="Seu nome" defaultValue={nome} placeholder="Como te chamo?" onBlur={(e) => { const value = e.target.value.trim(); if (value !== nome) update((s) => { s.nome = value; }); }} />
      </Row>
      <Row title="Aparência">
        <Segmented<ThemeChoice>
          label="Aparência" value={theme} onChange={(choice) => { setTheme(choice); applyTheme(choice); }}
          options={[{ id: 'light', label: <><Sun size={14} />Clara</> }, { id: 'dark', label: <><Moon size={14} />Escura</> }, { id: 'system', label: <><Monitor size={14} />Do sistema</> }]}
        />
      </Row>
      <Row title="Lembretes" hint="Início de cada bloco da rotina, prazos do dia e jogos.">
        {permission === 'granted'
          ? <Toggle checked={notif.enabled} onChange={(enabled) => update((s) => { s.notif.enabled = enabled; })}>{notif.enabled ? 'Ligados' : 'Desligados'}</Toggle>
          : permission === 'denied'
            ? <span className="sub">Bloqueados pelo navegador. Libere nas permissões do site.</span>
            : <Button onClick={() => void Notification.requestPermission().then(setPermission)}>Permitir</Button>}
      </Row>
      <Row title="Avisar antes do jogo">
        <Input
          key={notif.leadMinutes} type="number" min={1} max={120} className="input-small" aria-label="Minutos antes do jogo" defaultValue={notif.leadMinutes}
          onBlur={(e) => { const value = clampLead(e.target.value ? e.target.valueAsNumber : null); if (value !== notif.leadMinutes) update((s) => { s.notif.leadMinutes = value; }); else e.target.value = String(value); }}
        /><span className="sub">minutos</span>
      </Row>
      {program && (
        <>
          <Row title="Abrir com o Windows" hint="Inicia escondido, perto do relógio."><Toggle checked={program.openAtLogin} onChange={(openAtLogin) => void saveProgram({ openAtLogin })}>{program.openAtLogin ? 'Sim' : 'Não'}</Toggle></Row>
          <Row title="Continuar aberto ao fechar a janela" hint="Os lembretes seguem funcionando. Para sair de vez, use o ícone perto do relógio."><Toggle checked={program.closeToTray} onChange={(closeToTray) => void saveProgram({ closeToTray })}>{program.closeToTray ? 'Sim' : 'Não'}</Toggle></Row>
        </>
      )}
      <Row title="Questionário inicial" hint="Revê áreas, rotina, hábitos, quadros e times. Nenhum registro é apagado.">
        <Button onClick={(e) => { closeDialog(e.currentTarget); go('boas-vindas'); }}><ListChecks size={14} />Refazer</Button>
      </Row>
      {program && !program.trial && (
        <Row title="Ver como pessoa nova" hint="Abre outro Rotina, vazio, para testar ou mostrar a alguém. Ele não toca nos seus dados e some ao fechar.">
          <Button onClick={() => void window.rotina?.openTrial().catch(() => toast('Não foi possível abrir a janela de teste.', { tone: 'error' }))}><UserPlus size={14} />Abrir</Button>
        </Row>
      )}
      <Row title="Seus dados" hint={program ? <>Um arquivo neste computador, com uma cópia por dia dos últimos 30 dias em que você usou o programa.<br /><code>{program.dataDir}</code></> : 'Guardados só neste navegador. Exporte de vez em quando ou use o programa para computador.'}>
        <Button onClick={exportState}><Download size={14} />Exportar</Button>
        <Button onClick={() => file.current?.click()}><Upload size={14} />Importar</Button>
        {program && <Button onClick={() => void window.rotina?.openDataFolder()}><FolderOpen size={14} />Abrir pasta</Button>}
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ''; }} />
      </Row>
      {program && <p className="sub version">Rotina {program.version}</p>}
    </Dialog>
  );
}
