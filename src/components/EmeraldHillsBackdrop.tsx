export function EmeraldHillsBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 h-[100lvh] min-h-screen w-full overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 38%, #2e4e2b 0%, #244023 58%, #1a331a 100%)',
      }}
      aria-hidden="true"
    />
  );
}
