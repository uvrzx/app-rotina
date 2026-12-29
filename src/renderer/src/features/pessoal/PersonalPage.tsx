import { countOpen } from '../../core/tasks';
import { update, useStore } from '../../core/store';
import { DAILY_LISTS, HOME_LISTS, PERSONAL_SECTIONS, type PersonalSection } from '../../core/types';
import { Blocks, type BlockDef } from '../../ui/Blocks';
import { Page } from '../../ui/Page';
import { ItemPanel } from './ItemPanel';

export function PersonalPage({ sub }: { sub: string }) {
  const { personal, pessoalLabels } = useStore();
  const custom = sub.startsWith('custom.') ? personal.customLists[sub.slice(7)] : undefined;
  const section: PersonalSection = PERSONAL_SECTIONS.find((id) => id === sub) ?? 'diario';

  if (custom) return <Page area="pessoal" art="rose" title={custom.label}><div className="card"><ItemPanel key={sub} path={sub} withValue withDate /></div></Page>;
  if (section === 'diario') {
    const blocks = Object.fromEntries(DAILY_LISTS.map((key): [string, BlockDef] => [key, {
      title: { value: personal.simpleLabels[key] ?? key, onSave: (value) => update((s) => { s.personal.simpleLabels[key] = value; }) },
      aside: <span className="count">{countOpen(personal[key])}</span>,
      body: <ItemPanel path={key} />,
    }]));
    return <Page area="pessoal" art="rose" title={pessoalLabels.diario}>{(editing) => <Blocks ctx="pessoal.diario" blocks={blocks} editing={editing} />}</Page>;
  }
  if (section === 'residencial') {
    const blocks = Object.fromEntries(HOME_LISTS.map((key): [string, BlockDef] => [key, {
      aside: <span className="count">{countOpen(personal.residencial[key])}</span>,
      body: <ItemPanel path={`residencial.${key}`} withDate />,
    }]));
    return <Page area="pessoal" art="rose" title={pessoalLabels.residencial}>{(editing) => <Blocks ctx="pessoal.residencial" blocks={blocks} editing={editing} />}</Page>;
  }
  return (
    <Page area="pessoal" art="rose" title={pessoalLabels[section]}>
      <div className="card"><ItemPanel key={section} path={section} withValue={section === 'wishlist'} withDate={section !== 'wishlist'} /></div>
    </Page>
  );
}
