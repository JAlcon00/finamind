import { useCallback, useEffect, useState } from 'react';

import { reportError } from '@/services/telemetry';

import { runStartup, StartupError, type StartupStage } from './startup';

export type StartupState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; stage: StartupStage; message: string };

/** Corre migraciones, datos iniciales y carga; si algo falla expone la etapa y `retry` para volver a intentar. */
export function useStartup(): StartupState & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<StartupState>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    runStartup()
      .then(() => alive && setState({ status: 'ready' }))
      .catch((e: unknown) => {
        const stage: StartupStage = e instanceof StartupError ? e.stage : 'load';
        const original = e instanceof StartupError ? e.original : e;
        reportError(original, { where: `startup.${stage}`, extra: { attempt } });
        if (alive) setState({ status: 'error', stage, message: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((a) => a + 1);
  }, []);
  return { ...state, retry };
}
