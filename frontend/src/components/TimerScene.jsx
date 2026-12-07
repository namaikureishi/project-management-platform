import './TimerScene.css'

// Pixel scene for the time tracking window.
// No timer running: the bunny sleeps under the stars with floating Zs.
// Timer running: the bunny hops along while the pixel grass scrolls by.
export default function TimerScene({ running = false }) {
  return (
    <div
      className={`timer-scene ${running ? 'is-running' : 'is-sleeping'}`}
      aria-hidden="true"
    >
      {running ? (
        <>
          <div className="timer-scene-clouds" />

          <div className="timer-scene-runner-wrap">
            <div className="timer-scene-shadow" />
            <div className="timer-sprite-run" />
          </div>
        </>
      ) : (
        <>
          <div className="timer-scene-moon" />

          <span className="timer-scene-star star-1" />
          <span className="timer-scene-star star-2" />
          <span className="timer-scene-star star-3" />
          <span className="timer-scene-star star-4" />

          <div className="timer-scene-sleeper-wrap">
            <div className="timer-sprite-sleep" />

            <span className="timer-zzz zzz-1" />
            <span className="timer-zzz zzz-2" />
            <span className="timer-zzz zzz-3" />
          </div>
        </>
      )}

      <div className="timer-scene-ground" />
    </div>
  )
}