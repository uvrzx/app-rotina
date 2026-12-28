import { useOverlay } from '../ui/overlay';
import { MeasuresDialog, WorkoutDialog } from '../features/fitness/dialogs';
import { TransactionDialog } from '../features/financas/TransactionDialog';
import { RoutineBlockDialog } from '../features/rotina/RoutineBlockDialog';
import { EditItemDialog, EditTaskDialog, NewTaskDialog } from '../features/tarefas/dialogs';
import { Palette } from './Palette';
import { SettingsDialog } from './SettingsDialog';
import { TabsDialog } from './TabsDialog';

export function Overlays() {
  const overlay = useOverlay();
  switch (overlay?.type) {
    case 'task': return <EditTaskDialog key={overlay.ref.id} taskRef={overlay.ref} />;
    case 'newTask': return <NewTaskDialog {...overlay} />;
    case 'item': return <EditItemDialog key={overlay.ref.id} itemRef={overlay.ref} />;
    case 'routineBlock': return <RoutineBlockDialog {...overlay} />;
    case 'transaction': return <TransactionDialog {...overlay} />;
    case 'workout': return <WorkoutDialog exercicio={overlay.exercicio} />;
    case 'measures': return <MeasuresDialog />;
    case 'palette': return <Palette />;
    case 'settings': return <SettingsDialog />;
    case 'tabs': return <TabsDialog />;
    case undefined: return null;
  }
}
