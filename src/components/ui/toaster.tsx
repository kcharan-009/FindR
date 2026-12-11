'use client';

import { Toaster as Sonner } from 'sonner';

export function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast: '!rounded-lg !border !border-line-strong !bg-raised !text-bone !shadow-3 !font-sans',
          description: '!text-silver',
        },
      }}
    />
  );
}
