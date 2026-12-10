import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { type ThemePref, useTheme } from '@/lib/theme';

/** "Theme" submenu (system / light / dark) for any user dropdown. */
export function ThemeSubmenu() {
  const { t } = useTranslation();
  const pref = useTheme((s) => s.pref);
  const setPref = useTheme((s) => s.setPref);
  const themes: { value: ThemePref; icon: typeof SunIcon; label: string }[] = [
    { value: 'system', icon: MonitorIcon, label: t('profile.themeSystem') },
    { value: 'light', icon: SunIcon, label: t('profile.themeLight') },
    { value: 'dark', icon: MoonIcon, label: t('profile.themeDark') },
  ];
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        {pref === 'dark' ? <MoonIcon /> : pref === 'light' ? <SunIcon /> : <MonitorIcon />}
        {t('profile.theme')}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {themes.map(({ value, icon: I, label }) => (
          <DropdownMenuItem key={value} onSelect={() => setPref(value)}>
            <I /> <span className="flex-1">{label}</span>
            {pref === value && <CheckIcon className="text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
