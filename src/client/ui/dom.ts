type Props = Record<string, string | number | boolean | ((event: never) => void) | undefined>;
type Child = Node | string | number | false | null | undefined;

/**
 * Makes an element. Text always goes in as text, never as markup, because some of it
 * comes from players and from the AI.
 */
export function h<Tag extends keyof HTMLElementTagNameMap>(
	tag: Tag,
	props: Props = {},
	...children: Child[]
): HTMLElementTagNameMap[Tag] {
	const element = document.createElement(tag);
	for (const [name, value] of Object.entries(props)) {
		if (value === undefined || value === false) continue;
		if (typeof value === "function")
			element.addEventListener(name.slice(2), value as EventListener);
		else element.setAttribute(name, value === true ? "" : String(value));
	}
	for (const child of children) {
		if (child === null || child === undefined || child === false) continue;
		element.append(typeof child === "number" ? String(child) : child);
	}
	return element;
}

export const calm = matchMedia("(prefers-reduced-motion: reduce)");

export const wait = (seconds: number): Promise<void> =>
	new Promise((done) => setTimeout(done, seconds * 1000));

/** Types a line out letter by letter. Finishes at once when `skip` says so. */
export async function typeOut(
	target: HTMLElement,
	text: string,
	skip: () => boolean,
	perLetter = 0.028,
): Promise<void> {
	// Screen readers get the whole line at once.
	target.setAttribute("aria-label", text);
	if (calm.matches) {
		target.textContent = text;
		return;
	}
	const letters = [...text];
	for (let i = 1; i <= letters.length && !skip() && target.isConnected; i++) {
		target.textContent = letters.slice(0, i).join("");
		await wait(/[.,?]/.test(letters[i - 1]) ? perLetter * 7 : perLetter);
	}
	target.textContent = text;
}

/** Copies text, also in browsers that hide the clipboard. */
export async function copy(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const box = h("textarea", { class: "off-screen", "aria-hidden": "true" });
		box.value = text;
		document.body.append(box);
		box.select();
		const worked = document.execCommand("copy");
		box.remove();
		return worked;
	}
}
