import { Chips, type Option } from './form';
import type { Account } from '@/domain';
import type { IconName } from '@/theme/icons';

const NONE = 'none';

export const ACCOUNT_ICON: Record<Account['type'], IconName> = { cash: 'banknote.fill', debit: 'creditcard.fill', bank: 'building.columns.fill', other: 'wallet.pass.fill' };

/** Elegir una cuenta (efectivo, débito o banco) o ninguna. `undefined` = ninguna. */
export function AccountChips({
  accounts,
  value,
  onChange,
  noneLabel = 'Ninguna',
}: {
  accounts: Account[];
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  noneLabel?: string;
}) {
  const options: Option<string>[] = [{ value: NONE, label: noneLabel }, ...accounts.map((a) => ({ value: a.id, label: a.name, icon: ACCOUNT_ICON[a.type] }))];
  const current = value && accounts.some((a) => a.id === value) ? value : NONE;
  return <Chips options={options} value={current} onChange={(v) => onChange(v === NONE ? undefined : v)} />;
}
