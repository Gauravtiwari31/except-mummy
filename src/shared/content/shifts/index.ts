import type { Shift, ShiftId } from "../../contract.ts";
import { bus } from "./bus.ts";
import { hackathon } from "./hackathon.ts";
import { hostel } from "./hostel.ts";
import { library } from "./library.ts";
import { nani } from "./nani.ts";

/** The week, in order. */
export const SHIFTS: Record<ShiftId, Shift> = { hostel, library, bus, nani, hackathon };
export const SHIFT_IDS = Object.keys(SHIFTS) as ShiftId[];
