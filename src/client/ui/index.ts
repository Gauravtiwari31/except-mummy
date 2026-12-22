import "./ui.css";
import type {
	Screens,
	Setup,
	ShiftLog,
	ShiftResult,
	Shift,
	WaveReply,
	WorldView,
} from "../../shared/contract.ts";
import { titleScreen } from "./title.ts";

export function createScreens(root: HTMLElement): Screens {
	/** Shows one screen, waits for its answer, then hands the keyboard back to the game. */
	async function show<T>(screen: {
		element: HTMLElement;
		done: Promise<T>;
		focus: HTMLElement;
	}): Promise<T> {
		root.replaceChildren(screen.element);
		screen.focus.focus({ preventScroll: true });
		const answer = await screen.done;
		screen.element.remove();
		document.querySelector<HTMLElement>("#stage")?.focus({ preventScroll: true });
		return answer;
	}
	const later = (): never => {
		throw new Error("not built yet");
	};
	return {
		title: (): Promise<Setup> => show(titleScreen()),
		briefing: (_shift: Shift, _setup: Setup) => later(),
		slate: (_rule: string, _wordLimit: number) => later(),
		algorithm: (_reply: Promise<WaveReply>, _rule: string, _wordLimit: number, _log: ShiftLog) =>
			later(),
		status: (_view: WorldView) => {},
		say: (_text: string) => {},
		result: (_result: ShiftResult) => later(),
		onButton: () => {},
	};
}
