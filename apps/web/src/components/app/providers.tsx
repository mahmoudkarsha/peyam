import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Direction } from 'radix-ui';
import { RTL_LOCALES, type Locale } from '@messenger/shared';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

/** Text direction of the current UI language. */
export function useDir(): 'ltr' | 'rtl' {
  const { i18n } = useTranslation();
  return RTL_LOCALES.includes(i18n.language as Locale) ? 'rtl' : 'ltr';
}

/** App-wide UI providers: text direction for Radix, tooltips and the toaster. */
export function AppProviders({ children }: { children: ReactNode }) {
  const dir = useDir();
  return (
    <Direction.Provider dir={dir}>
      <TooltipProvider delayDuration={300}>
        {children}
        <Toaster position="top-center" dir={dir} richColors={false} />
      </TooltipProvider>
    </Direction.Provider>
  );
}
