import { DurableObject } from "cloudflare:workers";
import { Ledger, type Permit, type Request } from "./ledger.ts";
import { readLimits } from "./limits.ts";

/** The one Durable Object that guards the AI allowance. All the thinking is in Ledger. */
export class Keeper extends DurableObject<Env> {
	readonly #ledger: Ledger;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		const { sql } = ctx.storage;
		this.#ledger = new Ledger(
			(query, ...values) => sql.exec(query, ...values).toArray(),
			readLimits((env as { LIMITS?: unknown }).LIMITS),
		);
	}

	open(request: Request): Permit {
		return this.#ledger.open(request);
	}
	settle(difference: number): void {
		this.#ledger.settle(difference);
	}
	takeGemini(address: string): boolean {
		return this.#ledger.takeGemini(address);
	}
	pauseGemini(): void {
		this.#ledger.pauseGemini();
	}
	save(key: string, versions: number, body: string): void {
		this.#ledger.save(key, versions, body);
	}
	today(): ReturnType<Ledger["today"]> {
		return this.#ledger.today();
	}
}
