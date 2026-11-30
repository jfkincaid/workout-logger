import { useUpdatePrompt } from './hooks/useUpdatePrompt';

export function App() {
  const { updateReady, reload } = useUpdatePrompt();
  return (
    <>
      <h1>Workout Logger</h1>
      {updateReady && (
        <div role="status">
          Update ready:{' '}
          <button type="button" onClick={reload}>
            Reload
          </button>
        </div>
      )}
    </>
  );
}
