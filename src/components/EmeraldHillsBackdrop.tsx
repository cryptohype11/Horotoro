import { useState } from 'react';

const BACKDROP_IMAGE_SRC = './src/assets/images/golden_emerald_hills_backdrop_1795994615598.jpg';

export function EmeraldHillsBackdrop() {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b from-[#2b74a6] via-[#d9be89] to-[#2e5f18]"
      aria-hidden="true"
    >
      {!failed && (
        <img
          src={BACKDROP_IMAGE_SRC}
          alt=""
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full scale-[1.01] object-cover object-center transition-opacity duration-500 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Whisper-subtle depth vignette so the floating glass edge pops naturally */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(0,0,0,0) 42%, rgba(8,22,12,0.22) 100%)',
        }}
      />
    </div>
  );
}
