import type { ShiftId } from "../../../shared/contract.ts";
import { bus } from "./bus.ts";
import { hackathon } from "./hackathon.ts";
import { library } from "./library.ts";
import { nani } from "./nani.ts";
import type { Place } from "./place.ts";
import { paintRoom } from "./room.ts";
import { paintStreet } from "./street.ts";

const hostel: Place = { outside: paintStreet, inside: paintRoom, fan: true };

export const PLACES: Record<ShiftId, Place> = { hostel, library, bus, nani, hackathon };
