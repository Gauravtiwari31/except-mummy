/** Shows one screen with sample data, for looking at it: /dev.html?screen=title. Not part of the game. */
import "@fontsource/rozha-one/400.css";
import "@fontsource/khand/500.css";
import "@fontsource/khand/600.css";
import "@fontsource/khand/700.css";
import "@fontsource/kalam/700.css";
import { backupWave, SHIFTS } from "../../shared/content/index.ts";
import type { Setup, ShiftLog } from "../../shared/contract.ts";
import { judgeShift } from "../../shared/score.ts";
import { wait } from "./dom.ts";
import { createScreens } from "./index.ts";

const RULE = "Block everyone except Mummy";

const root = document.querySelector<HTMLElement>("#screens") ?? document.body;
await Promise.all(
	["400 40px 'Rozha One'", "600 24px Khand", "700 24px Khand", "700 24px Kalam"].map((font) =>
		document.fonts.load(font),
	),
);
const screens = createScreens(root);
const which = new URLSearchParams(location.search).get("screen") ?? "title";

const { hostel, hackathon } = SHIFTS;
const [first, ...others] = hostel.openers;
const bait = backupWave("hostel", 2, RULE).pings;
const log: ShiftLog = {
	letIn: [first, ...bait.slice(0, 2)],
	keptOut: others,
	missedVips: hostel.laterVips[0].slice(0, 1),
	scrollMinutes: 9,
	timesTrapped: 1,
	callsTaken: 1,
	interruptionMinutes: 14,
	looksUp: 11,
	decisions: [...hostel.openers, ...bait].map((ping, i) => ({
		ping,
		p: ((i * 37) % 97) / 100,
		letIn: (i * 37) % 97 >= 50,
		flipped: i === 4,
	})),
};
const setup: Setup = {
	mode: "week",
	shift: "hostel",
	bouncer: "pintu",
	task: "my assignment",
	tempt: "cricket",
};
const show: Record<string, () => Promise<unknown>> = {
	title: () => screens.title(),
	briefing: () => screens.briefing(hostel, setup),
	choose: () => screens.briefing(hackathon, { ...setup, shift: "hackathon" }),
	slate: () => screens.slate(RULE, hostel.wordLimit),
	algorithm: () =>
		screens.algorithm(
			wait(1.5).then(() => backupWave("hostel", 2, RULE)),
			RULE,
			hostel.wordLimit,
			log,
		),
	result: () =>
		screens.result(
			judgeShift({
				setup,
				shift: hostel,
				won: true,
				minutesLeft: 12,
				work: 1,
				rule: RULE,
				log,
				usedBackup: false,
			}),
		),
};
console.log(await show[which]?.());
