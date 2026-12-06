import Mascot from './Mascot'
import './TimerScene.css'

// A little decorative scene for the time tracking card: the bunny hops
// along while the pixel grass scrolls past, like the Chrome dino game.
// It plays all the time as an idle animation and speeds up while a
// timer is running.
export default function TimerScene({ running = false }) {
  return (
    <div
      className={`timer-scene ${running ? 'is-running' : ''}`}
      aria-hidden="true"
    >
      <div className="timer-scene-clouds" />

      <div className="timer-scene-bunny-wrap">
        <div className="timer-scene-shadow" />
        <Mascot className="timer-scene-bunny" />
      </div>

      <div className="timer-scene-ground" />
    </div>
  )
}