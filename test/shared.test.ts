import { expect, it } from "vite-plus/test";
import { GAME_TITLE } from "../src/shared/game.ts";

it("knows its own name", () => {
	expect(GAME_TITLE).toBe("Except Mummy");
});
