import { memo } from 'react';
import { Toaster } from 'sonner';
import { useTheme } from '../theme/theme-context';

export const NexoraToaster = memo(function NexoraToaster() {
  const { theme } = useTheme();

  return (
    <Toaster
      theme={theme}
      position="top-right"
      richColors
      closeButton
      expand
      visibleToasts={4}
    />
  );
});
