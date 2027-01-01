import { Fragment } from 'react';
import { useOverlay, type Overlay } from '../ui/overlay';
import { MeasuresDialog, WorkoutDialog } from '../features/fitness/dialogs';
import { TransactionDialog } from '../features/financas/TransactionDialog';
import { PlanDialog, TemplatesDialog } from '../features/treino/Plans';
import { TeamDialog, TeamsDialog } from '../features/jogos/TeamsDialog';
import { RoutineBlockDialog } from '../features/rotina/RoutineBlockDialog';
import { EditItemDialog, EditTaskDialog, NewTaskDialog } from '../features/tarefas/dialogs';
import { Palette } from './Palette';
import { SettingsDialog } from './SettingsDialog';
import { TabsDialog } from './TabsDialog';

function dialogFor(overlay: Overlay) {
  switch (overlay.type) {
    case 'task': return <EditTaskDialog taskRef={overlay.ref} />;
    case 'newTask': return <NewTaskDialog {...overlay} />;
    case 'item': return <EditItemDialog itemRef={overlay.ref} />;
    case 'routineBlock': return <RoutineBlockDialog {...overlay} />;
    case 'transaction': return <TransactionDialog {...overlay} />;
    case 'workout': return <WorkoutDialog exercicio={overlay.exercicio} />;
    case 'measures': return <MeasuresDialog />;
    case 'palette': return <Palette />;
    case 'settings': return <SettingsDialog />;
    case 'tabs': return <TabsDialog />;
    case 'teams': return <TeamsDialog />;
    case 'plan': return <PlanDialog id={overlay.id} />;
    case 'planTemplates': return <TemplatesDialog />;
    case 'team': return <TeamDialog id={overlay.id} />;
  }
}

export function Overlays() {
  const overlay = useOverlay();
  return overlay && <Fragment key={overlay.openId}>{dialogFor(overlay)}</Fragment>;
}
