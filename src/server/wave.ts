import {
	countWords,
	type Ping,
	type ShiftId,
	type WaveReply,
	type WaveRequest,
} from "../shared/contract.ts";
import {
	APPS,
	backupWave,
	describePing,
	isAppName,
	SHIFTS,
	WAVE_SIZE,
} from "../shared/content/index.ts";
import { algorithmPrompt } from "./algorithm.ts";
import type { Job, RunAI } from "./answer.ts";
import { isUnfit, normalRule, oneEmoji, quoteFrom, tidy } from "./clean.ts";
import { DECIDER, type Decisions, decisionCost } from "./door.ts";

/** Writes well and costs little, but takes a while. So the game asks for a wave long before it needs one. */
const WRITER = "@cf/google/gemma-4-26b-a4b-it";
const NEURONS_PER_TOKEN = { in: 9091 / 1e6, out: 27273 / 1e6 };
const ESTIMATE = { writing: 24, checking: 3 };

/** With fewer good pings than this the whole answer is thrown away. */
const FEWEST = 3;

interface Written {
	choices?: { message?: { content?: string | null } }[];
	usage?: { prompt_tokens: number; completion_tokens: number };
}

/** Cleans what the AI wrote and drops everything that isn't fit to show. */
export function readWave(raw: unknown, request: WaveRequest): Omit<WaveReply, "source"> {
	const { taunt, exploit, pings } = (raw ?? {}) as {
		taunt?: unknown;
		exploit?: unknown;
		pings?: unknown;
	};
	const seen = new Set<string>();
	const good: Ping[] = [];
	for (const item of Array.isArray(pings) ? pings : []) {
		const { app, from, text, trick, reveal, revealIcon } = (item ?? {}) as Record<string, unknown>;
		if (typeof app !== "string" || !isAppName(app)) continue;
		const card = { from: tidy(from, 28).replace(/[.,]+$/, ""), text: tidy(text, 90) };
		const truth = { trick: tidy(trick, 40), reveal: tidy(reveal, 50).replace(/\.$/, "") };
		const same = card.from.toLowerCase();
		if (!card.from || !card.text || !truth.reveal || seen.has(same)) continue;
		if (isUnfit(Object.values({ ...card, ...truth }).join(" ")) || couldBeReal(card.from, request))
			continue;
		seen.add(same);
		good.push({
			id: `a${request.wave}-${good.length}`,
			...APPS[app],
			...card,
			...truth,
			truth: "bait",
			revealIcon: oneEmoji(revealIcon, APPS[app].icon),
		});
	}
	if (good.length < FEWEST) throw new Error(`only ${good.length} good pings`);
	const line = tidy(taunt, 110);
	const quote = quoteFrom(request.rule, exploit);
	return {
		taunt:
			line && !isUnfit(line) && countWords(line) <= 18
				? line
				: backupWave(request.shift, request.wave, request.rule).taunt,
		exploit: quote,
		pings: good.slice(0, WAVE_SIZE),
	};
}

/** Bait may not come from exactly the name of somebody who matters, unless they are known to send junk too. */
function couldBeReal(from: string, { shift }: WaveRequest): boolean {
	const { openers, laterVips } = SHIFTS[shift];
	const written = [...openers, ...laterVips.flat()].filter(
		(ping) => ping.from.toLowerCase() === from.toLowerCase(),
	);
	return (
		written.some(({ truth }) => truth === "vip") && !written.some(({ truth }) => truth !== "vip")
	);
}

/** The fairness check: a second AI looks at every ping and asks whether it could really be them. */
async function dropUnfair(pings: Ping[], request: WaveRequest, ai: RunAI, signal: AbortSignal) {
	const people = SHIFTS[request.shift].vips.map(({ name }) => name);
	const input = {
		model: "clef-flash",
		state: {
			people_who_must_get_through: people,
			messages: Object.fromEntries(
				pings.map(({ app, from, text }, i) => [`p${i}`, { app, from, text }]),
			),
		},
		questions: Object.fromEntries(
			pings.map((_, i) => [
				`p${i}`,
				{
					type: "noul",
					instructions: `Was p${i} really written by ${people.join(" or by ")} in person? Answer no if it is an advert, show, game, group, forward or impostor.`,
				},
			]),
		),
	};
	try {
		const result = (await ai(DECIDER, input, signal)) as Decisions;
		const fair = pings.filter((_, i) => (result.answers?.[`p${i}`]?.noul ?? 0) < 0.5);
		return { fair, neurons: decisionCost(result, ESTIMATE.checking) };
	} catch {
		// The rules in readWave have already looked at them, so a missing check is no reason to stop.
		return { fair: pings, neurons: ESTIMATE.checking };
	}
}

/** Always six, topped up from the written bait. */
function complete(reply: Omit<WaveReply, "source">, request: WaveRequest): WaveReply {
	const spare = backupWave(request.shift, request.wave, request.rule).pings;
	const used = new Set(reply.pings.map(({ from }) => from.toLowerCase()));
	const extra = spare.filter(({ from }) => !used.has(from.toLowerCase()));
	return { source: "ai", ...reply, pings: [...reply.pings, ...extra].slice(0, WAVE_SIZE) };
}

/** Did we write this line? Anything else in a request could have been typed by anybody. */
function isOurs(line: string, shift: ShiftId): boolean {
	const { openers, laterVips, backupBait } = SHIFTS[shift];
	return [...openers, ...laterVips.flat(), ...backupBait.flat()].some(
		(ping) => describePing(ping) === line,
	);
}

export function waveJob(request: WaveRequest): Job<WaveReply> {
	const { shift, wave, bouncer, rule, lastRule, task, tempt, gotIn, blocked, habits } = request;
	const prompt = algorithmPrompt(request);
	return {
		name: "wave",
		// Our own lines among what got in are left out, or no two questions would ever be the same.
		// Everything else counts: invented text may only come back to the person who sent it.
		question: [
			shift,
			wave,
			bouncer,
			normalRule(rule),
			normalRule(lastRule ?? ""),
			normalRule(task),
			normalRule(tempt),
			...[...gotIn, ...blocked, ...(habits ?? [])].filter((line) => !isOurs(line, shift)),
		],
		versions: 3,
		neurons: ESTIMATE.writing + ESTIMATE.checking,
		wait: { cloudflare: 16_000, patience: 8000, gemini: 8000 },
		async cloudflare({ ai, signal }) {
			const { system, turns, schema, temperature } = prompt;
			const { choices, usage } = (await ai(
				WRITER,
				{
					messages: [{ role: "system", content: system }, ...turns],
					response_format: {
						type: "json_schema",
						json_schema: { name: "wave", schema, strict: true },
					},
					chat_template_kwargs: { enable_thinking: false },
					max_completion_tokens: 900,
					temperature,
				},
				signal,
			)) as Written;
			const reply = readWave(JSON.parse(choices?.[0]?.message?.content ?? ""), request);
			const { fair, neurons } = await dropUnfair(reply.pings, request, ai, signal);
			if (fair.length < FEWEST) throw new Error(`only ${fair.length} fair pings`);
			const writing = usage
				? usage.prompt_tokens * NEURONS_PER_TOKEN.in +
					usage.completion_tokens * NEURONS_PER_TOKEN.out
				: ESTIMATE.writing;
			return {
				reply: complete({ ...reply, pings: fair }, request),
				neurons: writing + neurons,
				model: WRITER,
			};
		},
		async gemini(ask) {
			return complete(readWave(await ask(prompt), request), request);
		},
		backup: () => backupWave(shift, wave, rule),
		pack: ({ taunt, exploit, pings }) => JSON.stringify({ taunt, exploit, pings }),
		unpack: (body) => {
			const reply = JSON.parse(body) as Omit<WaveReply, "source">;
			// The saved rule may have had other capitals.
			return { source: "saved", ...reply, exploit: quoteFrom(rule, reply.exploit) };
		},
	};
}
