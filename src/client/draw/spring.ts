/**
 * Moves a set of numbers towards where they should be, with a little overshoot.
 * It is what gives every pose its weight.
 */
export class Springs<Pose extends Record<keyof Pose, number>> {
	readonly now: Pose;
	private readonly speed: Record<keyof Pose, number>;
	private readonly keys: (keyof Pose)[];

	constructor(start: Pose) {
		this.now = { ...start };
		this.keys = Object.keys(start) as (keyof Pose)[];
		this.speed = Object.fromEntries(this.keys.map((key) => [key, 0])) as Record<keyof Pose, number>;
	}

	/** `stiffness` is how fast, `damping` how soon it stops swinging. */
	step(target: Pose, dt: number, stiffness = 260, damping = 22): Pose {
		// Small steps, or a slow frame would make it explode.
		const steps = Math.max(1, Math.ceil(dt / 0.008));
		const h = Math.min(dt, 0.1) / steps;
		const now = this.now as Record<keyof Pose, number>;
		for (let i = 0; i < steps; i++) {
			for (const key of this.keys) {
				this.speed[key] += ((target[key] - now[key]) * stiffness - this.speed[key] * damping) * h;
				now[key] += this.speed[key] * h;
			}
		}
		return this.now;
	}

	/** A sudden push. */
	nudge(key: keyof Pose, speed: number): void {
		this.speed[key] += speed;
	}
}
