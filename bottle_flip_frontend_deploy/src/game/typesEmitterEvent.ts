import type { BookEventBottleWinInfo, BookEventFinalWin } from './typesBookEvent';

export type EmitterEventGame =
	| { type: 'winInfo'; data: BookEventBottleWinInfo }
	| { type: 'finalWin'; data: BookEventFinalWin };
