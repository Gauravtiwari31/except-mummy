import type { AppKind } from "../contract.ts";

/** Every app in the game is made up. The Algorithm may only choose from this list. */
export const APPS = {
	ChitChat: { app: "ChitChat", icon: "💬", kind: "chat" },
	"ChitChat group": { app: "ChitChat", icon: "👥", kind: "group" },
	BakBak: { app: "BakBak", icon: "🎧", kind: "group" },
	OneMore: { app: "OneMore", icon: "🎵", kind: "video" },
	StreamBuddy: { app: "StreamBuddy", icon: "📺", kind: "video" },
	ShopKaro: { app: "ShopKaro", icon: "🛒", kind: "shop" },
	CricPing: { app: "CricPing", icon: "🏏", kind: "sport" },
	TiffinRush: { app: "TiffinRush", icon: "🍛", kind: "food" },
	PixelRaid: { app: "PixelRaid", icon: "👾", kind: "game" },
	MailBox: { app: "MailBox", icon: "📧", kind: "mail" },
	"Station Road Bank": { app: "Station Road Bank", icon: "🏦", kind: "bank" },
	ExamCell: { app: "ExamCell", icon: "📚", kind: "work" },
} as const satisfies Record<string, { app: string; icon: string; kind: AppKind }>;

export type AppName = keyof typeof APPS;
export const APP_NAMES = Object.keys(APPS) as AppName[];
export const isAppName = (name: string): name is AppName => Object.hasOwn(APPS, name);
