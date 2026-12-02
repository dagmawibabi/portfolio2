// The Telegram-era AMA archive, shaped for lookups by post id.
import past from './past-amas.json';

export interface PastAnswer {
	id: number;
	date: string;
	questions: string[];
	answer: string;
}
export interface PastSession {
	id: number;
	date: string;
	prompt: string;
	answers: PastAnswer[];
}

export const pastSessions: PastSession[] = (past.sessions as PastSession[])
	.map((s) => ({ ...s, answers: s.answers.filter((a) => a.questions.length) }))
	.filter((s) => s.answers.length);

export const sessionTitle = (s: PastSession) => s.prompt.split('\n')[0];

export function findPast(id: number) {
	for (const s of pastSessions) {
		const i = s.answers.findIndex((a) => a.id === id);
		if (i >= 0) return { session: s, answer: s.answers[i], index: i };
	}
	return null;
}
