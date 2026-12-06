import { JumpingBunny, SleepingBunny } from './BunnySprites'
import './TimerScene.css'

// A little decorative scene for the time tracker window.
// Timer stopped: the bunny sleeps (with floating Zs) and the grass is still.
// Timer running: the bunny hops along while the pixel grass scrolls past,
// like the Chrome dino game.
export default function TimerScene({ running = false }) {
  return (
    <div
      className={`timer-scene ${running ? 'is-running' : 'is-sleeping'}`}
      aria-hidden="true"
    >
      <div className="timer-scene-clouds" />

      <div className="timer-scene-bunny-wrap">
        <div className="timer-scene-shadow" />
        {running ? <JumpingBunny /> : <SleepingBunny />}
      </div>

      <div className="timer-scene-ground" />
    </div>
  )
}