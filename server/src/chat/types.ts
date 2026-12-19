export type NemoExpression = 'happy' | 'thinking' | 'concerned' | 'celebrating' | 'idle';
export type ChatCard = { label: string; value: string; basis: 'actual' | 'estimate' };
export type NemoReply = { answer: string; expression: NemoExpression; suggestions: string[]; cards: ChatCard[] };
